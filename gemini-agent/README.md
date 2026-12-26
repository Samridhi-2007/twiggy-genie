# Twiggy Genie Gemini agent

The agent connects the React chat to Gemini and the commerce tools exposed by the MCP server. The Commerce API remains responsible for restaurant, cart and order operations and persists data in PostgreSQL.

## Architecture

```text
genie-web → Gemini agent HTTP API → Gemini API
                    ↕
                 MCP client → mcp-server /mcp → commerce-api → PostgreSQL
```

`src/gemini.js` sends content generation requests and validates response structure. `src/agent.js` coordinates tool calls and conversation history. `src/mcp.js` provides the MCP client, and `src/http.js` exposes chat and confirmation routes. The host supplies the conversation and identity scoped dependencies. Order placement and cancellation require an explicit confirmation action.

## Prerequisites

- Node.js 22 or newer and npm.
- For live use, a Gemini API key, the frontend, MCP server, Commerce API and its database.
- The included host supplies the agent HTTP server and conversation management.

## Installation and tests

From `gemini-agent/` run

```sh
npm ci
npm test
```

Tests use mocked Gemini responses and local MCP HTTP fixtures. No paid API key is required. Local HTTP tests need loopback access.

## Gemini configuration

Copy `.env.example` to `.env` for local development and supply your own key in the local environment. The client reads these variables from the backend process environment.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key. Required for live generation. |
| `GEMINI_MODEL` | Model name. Defaults to `gemini-3.5-flash-lite`. |
| `GEMINI_DAILY_REQUEST_LIMIT` | Process-local daily attempt budget, default 400. |
| `GEMINI_RPM_LIMIT` | Maximum attempts in a rolling 60-second window, default 12. |
| `GEMINI_MAX_OUTPUT_TOKENS` | Maximum output tokens per generation, default 1024. |
| `GEMINI_MAX_INPUT_CHARS` | Maximum serialized conversation characters per request, default 100000. |
| `GEMINI_HISTORY_TURNS` | Previous conversation turns retained before a new message, default 6. |

Each outgoing generation attempt consumes a slot, including tool-calling rounds and failed or timed-out attempts. Locally rejected requests do not consume slots. The daily counter resets at 00:00 UTC and the minute window rolls across midnight. This is an application budget and does not necessarily match Google's reset or quota accounting. Google remains authoritative and may reject requests earlier due to request, token or other limits.

The counters are in memory per shared Gemini client. Restarting the process resets them, and separate processes do not share a budget. Run one agent process for evaluation and account for any other consumers of the same Google project. The character bound is an approximate input-size guard, not a token counter. No automatic generation retries or simulated AI responses are used. After an interrupted multi-step request, review the cart or order status before repeating it.

The client also accepts `apiKey`, `model`, `timeoutMs` and `fetchImpl` options when constructed programmatically. The default request timeout is 20 seconds. The included `npm start` command loads the optional local `.env` file.

## Local development

1. Start the existing Commerce API and MCP server using their project instructions. The MCP development endpoint is `http://localhost:3001/mcp` and the Commerce API defaults to `http://localhost:8080`.
2. Start the included host with `npm start` from `gemini-agent/`.
3. Start the React development server from `genie-web/` with `npm install` and `npm run dev`. Its Vite proxy forwards `/genie-api` to `GENIE_PROXY_TARGET`, defaulting to `http://localhost:3002`. `VITE_GENIE_AGENT_URL` can override the frontend API base.
4. Use the Genie chat after the frontend's existing evaluation session has initialized.

The existing host can be started from this directory with

```powershell
node --env-file=.env src/server.js
```

The default host port is 3002 for the Vite proxy. Alternatively, run `npm start`. Evaluation sessions can browse and chat, but order confirmations require a customer session.

The HTTP API accepts POST requests to `/api/chat` with `conversationId` and `message`, and to `/api/confirm/order` or `/api/confirm/cancel` with `conversationId` and `confirmationId`. Chat supports `Accept: application/x-ndjson` for progress and a final result.

## Integration limitations

Live Gemini and authenticated MCP integration have not been verified. The host supplies `resolveAgent` and owns conversation lifetime and MCP client closure. The development proxy alone does not start that host. A request timeout does not establish whether an already-running commerce operation completed. Check order status before retrying a confirmation.
