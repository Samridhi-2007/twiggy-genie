import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createMcpClient } from "../src/mcp.js";

const object = (properties = {}, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const tools = [
  { name: "search_restaurants", inputSchema: object({ city: { type: "string", minLength: 1 } }, ["city"]) },
  { name: "get_menu", inputSchema: object({ restaurantId: { type: "string", minLength: 1 } }, ["restaurantId"]) },
  { name: "add_to_cart", inputSchema: object({ dishId: { type: "string", minLength: 1 }, quantity: { type: "integer", minimum: 1, maximum: 20 } }, ["dishId", "quantity"]) },
  { name: "view_cart", inputSchema: object() },
  { name: "preview_order", inputSchema: object() },
];

test("initializes, discovers and calls tools over Streamable HTTP", async () => {
  const calls = [];
  const authorizationHeaders = [];
  const http = createServer(async (req, res) => {
    authorizationHeaders.push(req.headers.authorization);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
    const server = new Server({ name: "mock", version: "1" }, { capabilities: { tools: {} } });
    server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
    server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      calls.push(params);
      return { content: [{ type: "text", text: JSON.stringify({ name: params.name }) }] };
    });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.once("close", () => { void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  });
  await new Promise(resolve => http.listen(0, "127.0.0.1", resolve));
  const client = createMcpClient({
    url: `http://127.0.0.1:${http.address().port}/mcp`,
    token: "test-customer-token",
  });
  try {
    assert.equal((await client.listTools()).length, tools.length);
    assert.ok(authorizationHeaders.length > 0);
    assert.ok(authorizationHeaders.every(header => header === "Bearer test-customer-token"));
    for (const [name, args] of [
      ["search_restaurants", { city: "Pune" }], ["get_menu", { restaurantId: "r1" }],
      ["add_to_cart", { dishId: "d1", quantity: 2 }], ["view_cart", {}], ["preview_order", {}],
    ]) {
      const result = await client.callTool(name, args);
      assert.equal(JSON.parse(result.content[0].text).name, name);
    }
    await assert.rejects(client.callTool("add_to_cart", { dishId: "d1", quantity: 0 }));
    assert.equal(calls.length, 5);
  } finally {
    await client.close();
    await new Promise(resolve => http.close(resolve));
  }
});


test("requires a bearer token when creating an HTTP transport", () => {
  assert.throws(
    () => createMcpClient({ url: "http://localhost:3001/mcp" }),
    /bearer token/i,
  );
});

