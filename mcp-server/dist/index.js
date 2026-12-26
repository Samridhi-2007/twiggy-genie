import express from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { registerCommerceTools } from "./commerceTools.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { handleStatelessRequest } from "./statelessTransport.js";
import { authMiddleware } from "./authMiddleware.js";
const app = express();
app.use(express.json());
const PORT = Number(process.env.PORT || 3001);
const COMMERCE_API = (process.env.COMMERCE_API_URL ||
    (process.env.COMMERCE_HOSTPORT ? `http://${process.env.COMMERCE_HOSTPORT}` : "http://localhost:8080")).replace(/\/$/, "");
// Request-specific authentication context
const authContext = new AsyncLocalStorage();
const requestContext = new AsyncLocalStorage();
function getAuthToken() {
    const token = authContext.getStore();
    if (!token) {
        throw new Error("Authentication context is missing.");
    }
    return token;
}
// Forward authenticated requests to Commerce API
async function commerceFetch(path, options = {}) {
    const token = getAuthToken();
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    const started = Date.now();
    const method = options.method ?? "GET";
    // Query strings can contain order confirmation tokens.
    const endpoint = path.split("?")[0]
        .replace(/\/restaurants\/[^/]+\/menu$/, "/restaurants/:id/menu")
        .replace(/\/orders\/\d+\/(track|cancel)$/, "/orders/:id/$1");
    try {
        const response = await fetch(`${COMMERCE_API}${path}`, {
            ...options,
            headers,
            signal: AbortSignal.timeout(10_000),
        });
        console.log("Commerce response", { requestId: requestContext.getStore(), method, endpoint, status: response.status, durationMs: Date.now() - started });
        return response;
    }
    catch (error) {
        const timeout = error instanceof Error && error.name === "TimeoutError";
        throw new Error(timeout ? "Commerce API request timed out" : "Commerce API unavailable");
    }
}
// Each stateless HTTP request owns a separate SDK server and transport.
function createMcpServer() {
    const mcpServer = new McpServer({
        name: "twiggy-genie",
        version: "1.0.0",
    });
    // MCP SDK error logging
    mcpServer.server.onerror = (error) => {
        console.error("MCP SDK ERROR:", error);
    };
    registerCommerceTools(mcpServer, commerceFetch);
    return mcpServer;
}
// Authenticated MCP endpoint
// Authenticated MCP endpoint
app.all("/mcp", authMiddleware, async (req, res) => {
    const requestId = randomUUID();
    const started = Date.now();
    res.setHeader("X-Request-Id", requestId);
    const method = typeof req.body?.method === "string" ? req.body.method : "unknown";
    const tool = method === "tools/call" && typeof req.body?.params?.name === "string" ? req.body.params.name : undefined;
    console.log("MCP request", { requestId, method, tool });
    const mcpServer = createMcpServer();
    res.once("close", () => {
        console.log("MCP response closed", {
            requestId,
            status: res.statusCode,
            completed: res.writableFinished,
            durationMs: Date.now() - started,
        });
    });
    try {
        const token = res.locals.authToken;
        console.log("\n--- MCP REQUEST START ---");
        console.log("Method:", req.method);
        console.log("Bearer token received.");
        await requestContext.run(requestId, () => authContext.run(token, () => handleStatelessRequest(mcpServer, req, res)));
        console.log("MCP handleRequest completed.");
        console.log("Response status:", res.statusCode);
        console.log("--- MCP REQUEST END ---\n");
    }
    catch (error) {
        console.error("MCP REQUEST ERROR:", error);
    }
});
// Start server
const httpServer = app.listen(PORT, () => {
    console.log(`Twiggy MCP Server running on http://localhost:${PORT}`);
    console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
});
function shutdown() {
    const deadline = setTimeout(() => process.exit(1), 12000);
    deadline.unref();
    httpServer.close(error => {
        clearTimeout(deadline);
        if (error)
            process.exitCode = 1;
    });
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
//# sourceMappingURL=index.js.map