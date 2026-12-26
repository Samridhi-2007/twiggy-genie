import { createChatServer } from "./http.js";
import { createCommerceAuthenticator } from "./auth.js";
import { createSessionManager } from "./sessionManager.js";
import { createGeminiClient } from "./gemini.js";

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || "127.0.0.1";

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error("Startup failed: GEMINI_API_KEY is not configured.");
  process.exit(1);
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error("Startup failed: PORT is invalid.");
  process.exit(1);
}

const gemini = createGeminiClient();

const authenticator = createCommerceAuthenticator();

const sessions = createSessionManager({
  gemini,
  mcpUrl: process.env.MCP_SERVER_URL || "http://localhost:3001/mcp",
});

const server = createChatServer({
  authenticate: token => authenticator.authenticate(token),

  resolveAgent: (identity, conversationId, token) =>
    sessions.resolveAgent(identity, conversationId, token),

  timeoutMs: Number(process.env.AGENT_REQUEST_TIMEOUT_MS || 60000),
});

server.on("error", async error => {
  console.error("Gemini Agent server error:", error.message);
  await sessions.close();
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  console.log("Twiggy Gemini Agent running.");
  console.log(`HTTP endpoint: http://${HOST}:${PORT}`);
  console.log(`Commerce API: ${process.env.COMMERCE_API_URL || "http://localhost:8080"}`);
  console.log(`MCP endpoint: ${process.env.MCP_SERVER_URL || "http://localhost:3001/mcp"}`);
  console.log(`Gemini model: ${process.env.GEMINI_MODEL || "gemini-2.5-flash"}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\nReceived ${signal}. Shutting down...`);

  server.close(async error => {
    await sessions.close();

    if (error) {
      console.error("Shutdown error:", error.message);
      process.exitCode = 1;
    } else {
      console.log("Gemini Agent stopped cleanly.");
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
