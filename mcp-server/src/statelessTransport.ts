import type { Request, Response } from "express";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

export async function handleStatelessRequest(
  server: McpServer,
  req: Request,
  res: Response,
): Promise<void> {
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  // handleRequest can return while an SSE response is still streaming.
  res.once("close", () => {
    void server.close().catch(() => console.error("MCP close failed"));
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal MCP server error" });
    } else if (!res.writableEnded) {
      res.destroy();
    }
    throw error;
  }
}
