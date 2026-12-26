import test from "node:test";
import assert from "node:assert/strict";
import { createSessionManager } from "../src/sessionManager.js";

const toolNames = [
  "search_restaurants", "get_menu", "add_to_cart", "view_cart",
  "preview_order", "place_order", "track_order", "cancel_order",
];

function setup(options = {}) {
  const clients = [];
  const replies = [];
  const gemini = {
    generate: async contents => {
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return reply || { role: "model", parts: [{ text: "Hello." }] };
    },
  };

  const manager = createSessionManager({
    gemini,
    createMcp: ({ url, token }) => {
      const client = {
        url,
        token,
        closed: false,
        calls: [],
        async listTools() {
          return toolNames.map(name => ({
            name,
            inputSchema: { type: "object" },
          }));
        },
        async callTool(name, args) {
          this.calls.push({ name, args });
          return {
            content: [{ type: "text", text: JSON.stringify({ success: true }) }],
          };
        },
        async close() {
          this.closed = true;
        },
      };
      clients.push(client);
      return client;
    },
    ...options,
  });

  return { manager, clients, replies };
}

const customer = { userId: "customer-1", identityType: "CUSTOMER" };
const anotherCustomer = { userId: "customer-2", identityType: "CUSTOMER" };
const evaluation = { userId: "evaluation-1", identityType: "EVALUATION" };

test("creates isolated agents and MCP clients per conversation", async () => {
  const { manager, clients } = setup();

  const first = await manager.resolveAgent(customer, "conversation-1", "token-1");
  const same = await manager.resolveAgent(customer, "conversation-1", "token-1");
  const second = await manager.resolveAgent(customer, "conversation-2", "token-1");

  assert.equal(first, same);
  assert.notEqual(first, second);
  assert.equal(clients.length, 2);
  assert.equal(manager.size, 2);

  await manager.close();
  assert.ok(clients.every(client => client.closed));
  assert.equal(manager.size, 0);
});

test("rejects another user attempting to access a conversation", async () => {
  const { manager, clients } = setup();

  await manager.resolveAgent(customer, "shared-id", "token-1");

  await assert.rejects(
    manager.resolveAgent(anotherCustomer, "shared-id", "token-2"),
    error => error.statusCode === 403,
  );

  assert.equal(clients.length, 1);
  await manager.close();
});

test("recreates the MCP connection when the JWT changes", async () => {
  const { manager, clients } = setup();

  const first = await manager.resolveAgent(customer, "conversation-1", "old-token");
  const second = await manager.resolveAgent(customer, "conversation-1", "new-token");

  assert.notEqual(first, second);
  assert.equal(clients.length, 2);
  assert.equal(clients[0].closed, true);
  assert.equal(clients[1].closed, false);

  await manager.close();
});

test("evaluation agents cannot invoke order tools", async () => {
  const { manager, replies, clients } = setup();

  replies.push(
    { role: "model", parts: [{ functionCall: { name: "preview_order", args: {} } }] },
    { role: "model", parts: [{ text: "Ordering is unavailable." }] },
  );

  const agent = await manager.resolveAgent(evaluation, "evaluation-chat", "eval-token");
  const result = await agent.chat("Place my order");

  assert.equal(result.message, "Ordering is unavailable.");
  assert.deepEqual(clients[0].calls, []);

  await manager.close();
});

test("expires idle sessions and closes their MCP clients", async () => {
  let currentTime = 1000;
  const { manager, clients } = setup({ idleTtlMs: 500, now: () => currentTime });

  await manager.resolveAgent(customer, "conversation-1", "token-1");
  currentTime += 501;

  await manager.sweep();

  assert.equal(manager.size, 0);
  assert.equal(clients[0].closed, true);

  await manager.close();
});

test("enforces the configured session capacity", async () => {
  const { manager } = setup({ maxSessions: 1 });

  await manager.resolveAgent(customer, "conversation-1", "token-1");

  await assert.rejects(
    manager.resolveAgent(customer, "conversation-2", "token-1"),
    /capacity reached/,
  );

  await manager.close();
});
