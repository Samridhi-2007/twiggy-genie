import test from "node:test";
import assert from "node:assert/strict";
import { conversationContents, createGeminiClient, GeminiError } from "../src/gemini.js";

test("maps conversation roles and returns Gemini content", async () => {
  const contents = conversationContents([
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Hi" },
  ]);
  assert.equal(contents[1].role, "model");
  const reply = { role: "model", parts: [{ text: "How can I help?" }] };
  const client = createGeminiClient({ apiKey: "test", fetchImpl: async (_, request) => {
    assert.deepEqual(JSON.parse(request.body).contents, contents);
    return { ok: true, json: async () => ({ candidates: [{ content: reply }] }) };
  } });
  assert.deepEqual(await client.generate(contents), reply);
});

test("reports unavailable and incomplete responses", async () => {
  for (const fetchImpl of [
    async () => { throw new Error("offline"); },
    async () => ({ ok: false, status: 503 }),
    async () => ({ ok: true, json: async () => ({ candidates: [] }) }),
  ]) {
    await assert.rejects(createGeminiClient({ apiKey: "test", fetchImpl }).generate([]), GeminiError);
  }
});

test("explains blocked and truncated model responses", async () => {
  for (const [payload, expected] of [
    [{ promptFeedback: { blockReason: "OTHER" } }, /rephrasing/],
    [{ candidates: [{ finishReason: "MAX_TOKENS" }] }, /shorter request/],
  ]) {
    const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => ({ ok: true, json: async () => payload }) });
    await assert.rejects(client.generate([]), expected);
  }
});

test("rejects malformed parts and function arguments", async () => {
  for (const parts of [null, [], [null], [{ functionCall: { name: "get_menu", args: [] } }],
    [{ functionCall: { args: {} } }], [{ text: 123 }]]) {
    const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => ({
      ok: true, json: async () => ({ candidates: [{ content: { parts } }] }),
    }) });
    await assert.rejects(client.generate([]), GeminiError);
  }
});

test("does not call Gemini when the API key is missing", async () => {
  let called = false;
  const client = createGeminiClient({ apiKey: "", fetchImpl: async () => { called = true; } });
  await assert.rejects(client.generate([]), /not configured/);
  assert.equal(called, false);
});

test("reports HTTP client and server errors", async () => {
  for (const status of [400, 429, 500, 503]) {
    const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => ({ ok: false, status }) });
    await assert.rejects(client.generate([]), error => error instanceof GeminiError && error.message.includes(String(status)));
  }
});

test("preserves the cause of a network failure", async () => {
  const failure = new TypeError("offline");
  const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => { throw failure; } });
  await assert.rejects(client.generate([]), error => error instanceof GeminiError && error.cause === failure);
});

test("aborts a request when the configured timeout expires", async () => {
  const client = createGeminiClient({ apiKey: "test", timeoutMs: 10, fetchImpl: async (_, { signal }) => {
    return new Promise((_, reject) => {
      const keepAlive = setTimeout(() => reject(new Error("timeout did not fire")), 1000);
      signal.addEventListener("abort", () => { clearTimeout(keepAlive); reject(signal.reason); }, { once: true });
    });
  } });
  await assert.rejects(client.generate([]), error => error instanceof GeminiError && error.cause?.name === "TimeoutError");
});

test("reports invalid JSON and missing candidate content", async () => {
  for (const json of [
    async () => { throw new SyntaxError("invalid JSON"); },
    async () => null,
    async () => ({}),
    async () => ({ candidates: [] }),
    async () => ({ candidates: [{}] }),
    async () => ({ candidates: [{ content: {} }] }),
  ]) {
    const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => ({ ok: true, json }) });
    await assert.rejects(client.generate([]), /incomplete response/);
  }
});

test("parses function calls and rejects non-object arguments", async () => {
  const content = { role: "model", parts: [{ functionCall: { name: "get_menu", args: { restaurantId: "r1" } } }] };
  const clientFor = value => createGeminiClient({ apiKey: "test", fetchImpl: async () => ({
    ok: true, json: async () => ({ candidates: [{ content: value }] }),
  }) });
  assert.deepEqual(await clientFor(content).generate([]), content);
  for (const args of [null, [], "{}", 1]) {
    await assert.rejects(clientFor({ parts: [{ functionCall: { name: "get_menu", args } }] }).generate([]), GeminiError);
  }
});

test("uses the configured model in the request URL", async () => {
  let url;
  const client = createGeminiClient({ apiKey: "test", model: "custom model", fetchImpl: async endpoint => {
    url = endpoint;
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Hi" }] } }] }) };
  } });
  await client.generate([]);
  assert.match(url, /\/models\/custom%20model:generateContent$/);
});

test("reads the model from the environment when no model is passed", async () => {
  const previous = process.env.GEMINI_MODEL;
  process.env.GEMINI_MODEL = "configured-model";
  try {
    let url;
    const client = createGeminiClient({ apiKey: "test", fetchImpl: async endpoint => {
      url = endpoint;
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Hi" }] } }] }) };
    } });
    await client.generate([]);
    assert.match(url, /\/models\/configured-model:generateContent$/);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previous;
  }
});
