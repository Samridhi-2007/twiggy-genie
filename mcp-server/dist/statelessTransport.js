import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
export async function handleStatelessRequest(server, req, res) {
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    // handleRequest can return while an SSE response is still streaming.
    res.once("close", () => {
        void server.close().catch(() => console.error("MCP close failed"));
    });
    try {
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
    }
    catch (error) {
        if (!res.headersSent) {
            res.status(500).json({ error: "Internal MCP server error" });
        }
        else if (!res.writableEnded) {
            res.destroy();
        }
        throw error;
    }
}
//# sourceMappingURL=statelessTransport.js.map