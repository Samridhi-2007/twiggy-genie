import { createAgent } from "./agent.js";
import { createMcpClient } from "./mcp.js";

const ORDER_TOOLS = new Set([
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
]);

export class SessionAccessError extends Error {
  constructor(message = "Conversation access denied.") {
    super(message);
    this.name = "SessionAccessError";
    this.statusCode = 403;
  }
}

export function createSessionManager({
  gemini,
  mcpUrl = process.env.MCP_SERVER_URL || "http://localhost:3001/mcp",
  createMcp = createMcpClient,
  maxSessions = 200,
  idleTtlMs = 30 * 60 * 1000,
  now = Date.now,
} = {}) {
  if (!gemini) throw new Error("A Gemini client is required.");
  if (!Number.isSafeInteger(maxSessions) || maxSessions < 1) {
    throw new Error("maxSessions must be a positive integer.");
  }
  if (!Number.isFinite(idleTtlMs) || idleTtlMs <= 0) {
    throw new Error("idleTtlMs must be positive.");
  }

  const sessions = new Map();

  async function closeSession(conversationId) {
    const session = sessions.get(conversationId);
    if (!session) return;

    sessions.delete(conversationId);

    try {
      await session.mcp.close();
    } catch {
      // Cleanup must not expose transport details or block other sessions.
    }
  }

  async function sweep() {
    const currentTime = now();

    for (const [conversationId, session] of sessions) {
      if (currentTime - session.lastUsed >= idleTtlMs) {
        await closeSession(conversationId);
      }
    }
  }

  async function resolveAgent(identity, conversationId, token) {
    if (
      !identity ||
      typeof identity.userId !== "string" ||
      !identity.userId.trim() ||
      !["CUSTOMER", "EVALUATION"].includes(identity.identityType) ||
      typeof conversationId !== "string" ||
      !conversationId.trim() ||
      typeof token !== "string" ||
      !token.trim()
    ) {
      throw new Error("Invalid session parameters.");
    }

    await sweep();

    let session = sessions.get(conversationId);

    if (session) {
      if (
        session.userId !== identity.userId ||
        session.identityType !== identity.identityType
      ) {
        throw new SessionAccessError();
      }

      if (session.token !== token) {
        await closeSession(conversationId);
        session = undefined;
      } else {
        session.lastUsed = now();
        return session.agent;
      }
    }

    if (sessions.size >= maxSessions) {
      throw new Error("Conversation capacity reached.");
    }

    const mcp = createMcp({ url: mcpUrl, token });

    try {
      const scopedMcp = identity.identityType === "EVALUATION"
        ? {
            async listTools() {
              return (await mcp.listTools()).filter(
                tool => !ORDER_TOOLS.has(tool.name),
              );
            },
            async callTool(name, args) {
              if (ORDER_TOOLS.has(name)) {
                throw new Error("This tool requires a customer account.");
              }
              return mcp.callTool(name, args);
            },
          }
        : mcp;

      const agent = createAgent({ gemini, mcp: scopedMcp });

      session = {
        userId: identity.userId,
        identityType: identity.identityType,
        token,
        mcp,
        agent,
        lastUsed: now(),
      };

      sessions.set(conversationId, session);
      return agent;
    } catch (error) {
      await mcp.close().catch(() => {});
      throw error;
    }
  }

  return {
    resolveAgent,
    sweep,
    async close() {
      await Promise.all(
        [...sessions.keys()].map(closeSession),
      );
    },
    get size() {
      return sessions.size;
    },
  };
}
