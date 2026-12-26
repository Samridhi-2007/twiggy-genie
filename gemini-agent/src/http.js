import { createServer } from "node:http";
import { GeminiQuotaError } from "./geminiBudget.js";

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw new Error("Invalid request body.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

export function createChatServer({
  authenticate,
  resolveAgent,
  timeoutMs = 60000,
} = {}) {
  if (typeof authenticate !== "function") {
    throw new Error("An authenticate dependency is required.");
  }
  if (typeof resolveAgent !== "function") {
    throw new Error("A resolveAgent dependency is required.");
  }

  return createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    const type = path === "/api/confirm/order"
      ? "place"
      : path === "/api/confirm/cancel"
        ? "cancel"
        : null;

    if (req.method !== "POST" || (!type && path !== "/api/chat")) {
      send(res, 404, { error: "Not found." });
      return;
    }

    const authorization = req.headers.authorization;
    const match = typeof authorization === "string"
      ? authorization.match(/^Bearer\s+(\S+)$/i)
      : null;

    if (!match) {
      send(res, 401, { error: "Authentication required." });
      return;
    }

    const token = match[1];
    let identity;

    try {
      identity = await authenticate(token);
    } catch {
      send(res, 503, { error: "Authentication service is unavailable." });
      return;
    }

    if (!identity) {
      send(res, 401, { error: "Invalid or expired token." });
      return;
    }

    if (
      typeof identity.userId !== "string" ||
      !identity.userId.trim() ||
      !["CUSTOMER", "EVALUATION"].includes(identity.identityType)
    ) {
      send(res, 503, { error: "Authentication service returned an invalid identity." });
      return;
    }

    if (type && identity.identityType !== "CUSTOMER") {
      send(res, 403, { error: "A customer account is required for this action." });
      return;
    }

    let body;

    try {
      body = await readBody(req);
      if (
        !body ||
        typeof body.conversationId !== "string" ||
        !body.conversationId.trim() ||
        body.conversationId.length > 128 ||
        (type
          ? typeof body.confirmationId !== "string" || !body.confirmationId
          : typeof body.message !== "string" || !body.message.trim() || body.message.length > 8000)
      ) {
        throw new Error();
      }
    } catch {
      send(res, 400, { error: "Invalid request." });
      return;
    }

    const stream = !type && req.headers.accept?.includes("application/x-ndjson");
    let timer;
    let expired = false;

    const emit = event => {
      if (!res.destroyed) res.write(JSON.stringify(event) + "\n");
    };

    try {
      const work = (async () => {
        const agent = await resolveAgent(identity, body.conversationId, token, req);

        if (expired) throw new Error("Request timed out.");
        if (!agent) throw new Error("Agent unavailable.");

        if (stream) {
          res.writeHead(200, { "Content-Type": "application/x-ndjson" });
        }

        return type
          ? agent.confirm(type, body.confirmationId)
          : agent.chat(body.message, {
              preferences: body.preferences,
              onProgress: progress => {
                if (stream && res.headersSent) emit({ type: "progress", ...progress });
              },
            });
      })();

      const result = await Promise.race([
        work,
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            expired = true;
            reject(new Error("Request timed out."));
          }, timeoutMs);
        }),
      ]);

      if (stream && res.headersSent) {
        emit({ type: "result", ...result });
        res.end();
      } else {
        send(res, 200, result);
      }
    } catch (cause) {
      const error = type
        ? "Confirmation failed. Check the order status before retrying."
        : cause instanceof GeminiQuotaError
          ? cause.message
          : "Genie could not respond. Please try again.";

      if (res.headersSent) {
        emit({ type: "error", error });
        res.end();
      } else {
        send(res, 503, { error });
      }
    } finally {
      clearTimeout(timer);
    }
  });
}
