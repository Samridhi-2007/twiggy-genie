import test from "node:test";
import assert from "node:assert/strict";
import { createAgent } from "../src/agent.js";

const names = ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order"];
const call = (name, args = {}) => ({ role: "model", parts: [{ functionCall: { name, args } }] });
const say = text => ({ role: "model", parts: [{ text }] });
function setup(replies, options = {}) {
  const calls = [];
  const seen = [];
  const mcp = {
    listTools: async () => names.map(name => ({ name, inputSchema: { type: "object" } })),
    callTool: async (name, args) => {
      calls.push({ name, args });
      if (options.fail === name) throw new Error("offline");
      const data = name === "get_menu" ? [{ id: "d1", veg_type: "veg", allergens: [], price: 100 }] :
        name === "preview_order" ? { confirmationToken: "preview-token", totalAmount: 240, expiresAt: "later" } : { name };
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    },
  };
  const gemini = { generate: async contents => {
    seen.push(structuredClone(contents));
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return reply;
  } };
  return { agent: createAgent({ gemini, mcp, ...options }), calls, seen };
}

test("sequential search, menu and cart results return to Gemini", async () => {
  const { agent, calls, seen } = setup([
    call("search_restaurants", { city: "Pune" }), call("get_menu", { restaurantId: "r1" }),
    call("add_to_cart", { dishId: "d1", quantity: 2 }), call("view_cart"), say("Cart updated."),
  ]);
  assert.equal((await agent.chat("Add two dosas")).message, "Cart updated.");
  assert.deepEqual(calls.map(c => c.name), names.slice(0, 4));
  assert.equal(seen[1].at(-1).parts[0].functionResponse.name, "search_restaurants");
});

test("placement requires preview and explicit confirmation", async () => {
  const { agent, calls } = setup([call("place_order", { confirmationToken: "invented" }), call("preview_order")]);
  await assert.rejects(agent.confirm("place"));
  const result = await agent.chat("Order this");
  assert.equal(result.preview.totalAmount, 240);
  assert.deepEqual(calls.map(c => c.name), ["view_cart", "preview_order"]);
  await agent.confirm("place", result.confirmation.id);
  assert.deepEqual(calls.at(-1), { name: "place_order", args: { confirmationToken: "preview-token" } });
  await assert.rejects(agent.confirm("place", result.confirmation.id));
});

test("cancellation requires explicit confirmation", async () => {
  const { agent, calls } = setup([call("cancel_order", { orderId: 12 })]);
  const result = await agent.chat("Cancel 12");
  assert.equal(result.confirmation.type, "cancel");
  assert.equal(calls.length, 0);
  await assert.rejects(agent.confirm("place"));
  await agent.confirm("cancel", result.confirmation.id);
  assert.deepEqual(calls, [{ name: "cancel_order", args: { orderId: 12 } }]);
});

test("tool failures return to Gemini and rounds are bounded", async () => {
  const { agent, seen } = setup([call("view_cart"), say("Cart unavailable.")], { fail: "view_cart" });
  assert.equal((await agent.chat("Show cart")).message, "Cart unavailable.");
  assert.ok(seen[1].at(-1).parts[0].functionResponse.response.error);
  const limited = setup([call("view_cart"), call("view_cart")], { maxRounds: 2 });
  await assert.rejects(limited.agent.chat("Show cart"), /iteration limit/);
});

test("reports progress and forwards call IDs with tracking results", async () => {
  const reply = { role: "model", parts: [{ functionCall: { name: "track_order", args: { orderId: 12 }, id: "call-1" } }] };
  const { agent, calls, seen } = setup([reply, say("Tracking received.")]);
  const progress = [];
  await agent.chat("Track 12", { onProgress: event => progress.push(event) });
  assert.deepEqual(calls, [{ name: "track_order", args: { orderId: 12 } }]);
  assert.deepEqual(progress, [{ tool: "track_order", status: "running", step: 1 }]);
  assert.equal(seen[1].at(-1).parts[0].functionResponse.id, "call-1");
});

test("retains completed tool results when the next model request fails", async () => {
  const { agent, seen } = setup([call("get_menu", { restaurantId: "r1" }), new Error("offline"), say("Hello")]);
  await assert.rejects(agent.chat("Show menu"), /offline/);
  await agent.chat("Hello again");
  assert.ok(seen[2].some(content => content.parts.some(part => part.functionResponse?.name === "get_menu")));
});

test("does not repeat an add after an uncertain tool failure", async () => {
  const { agent, calls, seen } = setup([
    call("get_menu", { restaurantId: "r1" }),
    call("add_to_cart", { dishId: "d1", quantity: 2 }),
    call("add_to_cart", { dishId: "d1", quantity: 2 }), say("Check your cart."),
  ], { fail: "add_to_cart" });
  await agent.chat("Add dosas");
  assert.equal(calls.length, 2);
  assert.match(seen[3].at(-1).parts[0].functionResponse.response.error, /unknown/);
});

test("malformed model calls do not execute tools", async () => {
  const { agent, calls } = setup([{ parts: [{ functionCall: { name: "add_to_cart", args: null } }] }]);
  await assert.rejects(agent.chat("Add dosas"), /incomplete response/);
  assert.equal(calls.length, 0);
});
