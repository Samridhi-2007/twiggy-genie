import test from "node:test";
import assert from "node:assert/strict";
import { createChatServer } from "../src/http.js";
import { GeminiQuotaError } from "../src/geminiBudget.js";

const customer = { userId: "customer-1", identityType: "CUSTOMER" };
const evaluation = { userId: "evaluation-1", identityType: "EVALUATION" };

async function withServer(options, run) {
  const server = createChatServer(options);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const post = (path, body, headers = {}) => fetch(base + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer test-token",
      ...headers,
    },
    body: JSON.stringify(body),
  });

  try {
    await run(post);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

const body = {
  conversationId: "conversation",
  message: "hello",
};

test("chat reports quota exhaustion in JSON and streamed responses", async () => {
  await withServer({
    authenticate: async () => customer,
    resolveAgent: async () => ({
      chat: async () => { throw new GeminiQuotaError("Genie has reached its daily request budget."); },
    }),
  }, async post => {
    const response = await post("/api/chat", body);
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /daily request budget/);
    const stream = await post("/api/chat", body, { Accept: "application/x-ndjson" });
    const event = JSON.parse((await stream.text()).trim());
    assert.equal(event.type, "error");
    assert.match(event.error, /daily request budget/);
  });
});

test("chat, progress, history and confirmations use the supplied customer agent", async () => {
  const history = [];
  const confirmations = [];

  await withServer({
    authenticate: async token => {
      assert.equal(token, "test-token");
      return customer;
    },
    resolveAgent: async (identity, id, token) => {
      assert.deepEqual(identity, customer);
      assert.equal(id, "conversation");
      assert.equal(token, "test-token");

      return {
        async chat(message, { onProgress }) {
          history.push(message);
          onProgress({ tool: "view_cart", status: "running" });
          return { message: history.join(", ") };
        },
        async confirm(type, confirmationId) {
          confirmations.push({ type, confirmationId });
          return { result: { status: type } };
        },
      };
    },
  }, async post => {
    const stream = await post(
      "/api/chat",
      body,
      { Accept: "application/x-ndjson" },
    );

    const events = (await stream.text()).trim().split("\n").map(JSON.parse);
    assert.equal(events[0].type, "progress");
    assert.equal(events[1].message, "hello");

    const again = await post("/api/chat", {
      conversationId: "conversation",
      message: "again",
    });
    assert.equal((await again.json()).message, "hello, again");

    for (const [path, type] of [["order", "place"], ["cancel", "cancel"]]) {
      const response = await post(`/api/confirm/${path}`, {
        conversationId: "conversation",
        confirmationId: "confirmation-1",
      });

      assert.equal(response.status, 200);
      assert.equal(confirmations.at(-1).type, type);
    }

    assert.equal((await post("/api/chat", { message: "bad" })).status, 400);
    assert.equal((await post("/api/tools/call", {})).status, 404);
  });
});

test("rejects requests without a bearer token", async () => {
  let authenticationCalls = 0;

  await withServer({
    authenticate: async () => {
      authenticationCalls++;
      return customer;
    },
    resolveAgent: async () => {
      throw new Error("Must not resolve agent");
    },
  }, async post => {
    const response = await post("/api/chat", body, { Authorization: "" });
    assert.equal(response.status, 401);
    assert.equal(authenticationCalls, 0);
  });
});

test("rejects invalid tokens", async () => {
  let agentCalls = 0;

  await withServer({
    authenticate: async () => null,
    resolveAgent: async () => {
      agentCalls++;
    },
  }, async post => {
    const response = await post("/api/chat", body);
    assert.equal(response.status, 401);
    assert.equal(agentCalls, 0);
  });
});

test("evaluation users can chat but cannot confirm orders or cancellations", async () => {
  let agentCalls = 0;

  await withServer({
    authenticate: async () => evaluation,
    resolveAgent: async () => {
      agentCalls++;
      return {
        async chat() {
          return { message: "Evaluation chat works." };
        },
        async confirm() {
          throw new Error("Must not confirm");
        },
      };
    },
  }, async post => {
    const chat = await post("/api/chat", body);
    assert.equal(chat.status, 200);

    const place = await post("/api/confirm/order", {
      conversationId: "conversation",
      confirmationId: "id",
    });
    assert.equal(place.status, 403);

    const cancel = await post("/api/confirm/cancel", {
      conversationId: "conversation",
      confirmationId: "id",
    });
    assert.equal(cancel.status, 403);

    assert.equal(agentCalls, 1);
  });
});

test("returns 503 when the authentication service is unavailable", async () => {
  let agentCalls = 0;

  await withServer({
    authenticate: async () => {
      throw new Error("Network failure");
    },
    resolveAgent: async () => {
      agentCalls++;
    },
  }, async post => {
    const response = await post("/api/chat", body);
    assert.equal(response.status, 503);
    assert.equal(agentCalls, 0);
  });
});

test("requires authentication and agent dependencies", () => {
  assert.throws(
    () => createChatServer({ resolveAgent: async () => ({}) }),
    /authenticate/,
  );

  assert.throws(
    () => createChatServer({ authenticate: async () => customer }),
    /resolveAgent/,
  );
});
