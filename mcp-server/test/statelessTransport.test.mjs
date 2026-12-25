import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { handleStatelessRequest } from "../dist/statelessTransport.js";

test("stateless requests remain independent across sequential and concurrent calls", async (t) => {
  const app = express();
  app.use(express.json());
  app.post("/mcp", async (req, res) => {
    const server = new McpServer({ name: "transport-test", version: "1.0.0" });
    server.tool("echo", { value: z.string() }, async ({ value }) => ({
      content: [{ type: "text", text: value }],
    }));
    try {
      await handleStatelessRequest(server, req, res);
    } catch {
      // The transport helper has already handled the HTTP response.
    }
  });
  const listener = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => listener.once("listening", resolve));
  t.after(() => new Promise((resolve, reject) => listener.close((err) => err ? reject(err) : resolve())));
  const url = `http://127.0.0.1:${listener.address().port}/mcp`;
  async function rpc(method, params, id = 1) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });
    assert.equal(response.status, 200);
    const body = await response.text();
    const data = response.headers.get("content-type")?.includes("text/event-stream")
      ? JSON.parse(body.split("\n").find((line) => line.startsWith("data: ")).slice(6))
      : JSON.parse(body);
    assert.equal(data.id, id);
    assert.equal(data.error, undefined);
    return data.result;
  }
  await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  for (let i = 0; i < 10; i++) {
    assert.equal((await rpc("tools/list", {})).tools[0].name, "echo");
  }
  await Promise.all(Array.from({ length: 20 }, async (_, i) => {
    const result = await rpc("tools/call", { name: "echo", arguments: { value: String(i) } });
    assert.equal(result.content[0].text, String(i));
  }));
});
