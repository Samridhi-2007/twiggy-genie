import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiBudget, GeminiQuotaError, recentConversation } from "../src/geminiBudget.js";
import { createGeminiClient } from "../src/gemini.js";
import { createAgent } from "../src/agent.js";

const reply = () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: "Hi" }] } }] }) });

test("daily budget resets at UTC midnight while the rolling minute remains active", () => {
  let time = 86400000 - 1000;
  const budget = createGeminiBudget({ dailyLimit: 2, minuteLimit: 2, now: () => time });
  budget.reserve();
  budget.reserve();
  assert.throws(() => budget.reserve(), error => error instanceof GeminiQuotaError && /daily/.test(error.message));
  time += 1000;
  assert.throws(() => budget.reserve(), error => error instanceof GeminiQuotaError && error.retryAfter === 59);
  time += 59000;
  budget.reserve();
  budget.reserve();
  assert.throws(() => budget.reserve(), /daily/);
});

test("concurrent generations reserve before fetching and count failed attempts", async () => {
  let calls = 0;
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  const client = createGeminiClient({ apiKey: "test", budget: createGeminiBudget({ dailyLimit: 3, minuteLimit: 2 }),
    fetchImpl: async () => { calls++; await waiting; throw new Error("offline"); } });
  const requests = Array.from({ length: 5 }, () => client.generate([]));
  release();
  const results = await Promise.allSettled(requests);
  assert.equal(calls, 2);
  assert.equal(results.filter(result => result.reason instanceof GeminiQuotaError).length, 3);
});

test("provider 429 is friendly and is never retried", async () => {
  let calls = 0;
  const client = createGeminiClient({ apiKey: "test", fetchImpl: async () => {
    calls++;
    return { ok: false, status: 429, headers: { get: () => "30" } };
  } });
  await assert.rejects(client.generate([]), error =>
    error instanceof GeminiQuotaError && error.retryAfter === "30" && /try again later/i.test(error.message));
  assert.equal(calls, 1);
});

test("bounds output and input before consuming a request", async () => {
  let calls = 0;
  const client = createGeminiClient({ apiKey: "test", maxOutputTokens: 100, maxInputChars: 50,
    budget: createGeminiBudget({ dailyLimit: 1, minuteLimit: 1 }),
    fetchImpl: async (_, options) => {
      calls++;
      assert.equal(JSON.parse(options.body).generationConfig.maxOutputTokens, 100);
      return reply();
    } });
  await assert.rejects(client.generate(["x".repeat(60)]), /too long/);
  await client.generate([], { generationConfig: { maxOutputTokens: 500 } });
  assert.equal(calls, 1);
});

test("history trimming retains complete tool exchanges", () => {
  const old = { role: "user", parts: [{ text: "old" }] };
  const current = { role: "user", parts: [{ text: "current" }] };
  const tool = { role: "user", parts: [{ functionResponse: { name: "get_menu", response: {} } }] };
  assert.deepEqual(recentConversation([old, current, tool], 1), [current, tool]);
});

test("tool rounds consume generation slots but explicit confirmation needs no generation", async () => {
  let generations = 0;
  const gemini = createGeminiClient({
    apiKey: "test",
    budget: createGeminiBudget({ dailyLimit: 1, minuteLimit: 12 }),
    fetchImpl: async () => {
      generations++;
      return { ok: true, json: async () => ({
        candidates: [{ content: { parts: [{ functionCall: { name: "preview_order", args: {} } }] } }],
      }) };
    },
  });
  const calls = [];
  const mcp = {
    listTools: async () => ["preview_order", "place_order"].map(name => ({ name, inputSchema: { type: "object" } })),
    callTool: async name => {
      calls.push(name);
      const result = name === "preview_order" ? { confirmationToken: "preview", totalAmount: 100 } :
        name === "view_cart" ? [] : { id: 1 };
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    },
  };
  const agent = createAgent({ gemini, mcp });
  const preview = await agent.chat("Preview my order");
  await agent.confirm("place", preview.confirmation.id);
  await assert.rejects(agent.chat("Find lunch"), GeminiQuotaError);
  assert.equal(generations, 1);
  assert.deepEqual(calls, ["view_cart", "preview_order", "place_order"]);
});

test("a second generation in the same chat consumes another slot", async () => {
  let generations = 0;
  const gemini = createGeminiClient({
    apiKey: "test",
    budget: createGeminiBudget({ dailyLimit: 1, minuteLimit: 12 }),
    fetchImpl: async () => {
      generations++;
      return { ok: true, json: async () => ({
        candidates: [{ content: { parts: [{ functionCall: { name: "search_restaurants", args: { city: "Example" } } }] } }],
      }) };
    },
  });
  const agent = createAgent({ gemini, mcp: {
    listTools: async () => [{ name: "search_restaurants", inputSchema: { type: "object" } }],
    callTool: async () => ({ content: [{ type: "text", text: "[]" }] }),
  } });
  await assert.rejects(agent.chat("Find lunch"), GeminiQuotaError);
  assert.equal(generations, 1);
});
