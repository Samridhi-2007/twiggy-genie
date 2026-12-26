import test from "node:test";
import assert from "node:assert/strict";
import { createAgent } from "../src/agent.js";
import { createGeminiClient } from "../src/gemini.js";

test("Gemini client and agent carry tool results through a preview and confirmation", async () => {
  const requests = [];
  const calls = [];
  const replies = [
    { functionCall: { name: "search_restaurants", args: { city: "Pune" } } },
    { functionCall: { name: "get_menu", args: { restaurantId: "r1" } } },
    { functionCall: { name: "add_to_cart", args: { dishId: "d1", quantity: 2 } } },
    { functionCall: { name: "preview_order", args: {} } },
  ];
  const gemini = createGeminiClient({ apiKey: "test", fetchImpl: async (_, options) => {
    requests.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ candidates: [{ content: { role: "model", parts: [replies.shift()] } }] }) };
  } });
  const names = ["search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order"];
  const mcp = {
    listTools: async () => names.map(name => ({ name, inputSchema: { type: "object" } })),
    callTool: async (name, args) => {
      calls.push({ name, args });
      const result = name === "get_menu" ? [{ id: "d1", veg_type: "veg", allergens: [], price: 100 }] :
        name === "preview_order" ? { confirmationToken: "preview", totalAmount: 200 } : { name };
      return { content: [{ type: "text", text: JSON.stringify(result) }] };
    },
  };
  const agent = createAgent({ gemini, mcp });
  const preview = await agent.chat("Find dosas in Pune and order two");
  assert.equal(preview.preview.totalAmount, 200);
  assert.deepEqual(calls.map(call => call.name), names.slice(0, 5));
  assert.equal(requests[1].contents.at(-1).parts[0].functionResponse.name, "search_restaurants");
  await agent.confirm("place", preview.confirmation.id);
  assert.deepEqual(calls.at(-1), { name: "place_order", args: { confirmationToken: "preview" } });
});
