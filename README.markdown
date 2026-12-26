# Twiggy Genie

**Food discovery and ordering through an AI assistant.**

Twiggy Genie is a food-ordering prototype that connects a React storefront,
Spring Boot Commerce API, PostgreSQL, an MCP server and a Gemini-powered agent.
It demonstrates how an assistant can discover dishes, manage a cart and present
an order preview for explicit confirmation.

## Overview

Food recommendations need to account for dietary preferences, allergens,
budget and delivery time. Twiggy Genie brings those constraints into a shared
commerce workflow used by the storefront and the assistant.

- Browse restaurants and menus across six cities.
- Filter by cuisine, diet, price, rating and estimated delivery time.
- Manage a cart, preview and confirm orders, track progress and request cancellation.
- Use Genie chat or the eight MCP commerce tools.
- Store customer preferences and use evaluation sessions for the prototype.

## Architecture

```mermaid
flowchart LR
  Web[React / Vite] --> Commerce[Spring Boot Commerce]
  Web --> Agent[Gemini Agent]
  Agent --> Model[Gemini API]
  Agent --> MCP[MCP Server]
  MCP --> Commerce
  Commerce --> DB[(PostgreSQL)]
```

| Component | Technology |
| --- | --- |
| Commerce | Java 17, Spring Boot, JPA, Flyway, PostgreSQL |
| MCP | TypeScript, official MCP SDK, Streamable HTTP |
| Agent | Node.js, Gemini API, MCP client |
| Web | React, Vite |
| Evaluation | Node.js, scripted and host-adapter modes |

## Repository

| Path | Purpose |
| --- | --- |
| [commerce-api/](commerce-api/) | Commerce endpoints, migrations and catalogue importer |
| [mcp-server/](mcp-server/) | MCP tool definitions and transport |
| [gemini-agent/](gemini-agent/) | Chat orchestration and agent HTTP host |
| [genie-web/](genie-web/) | Storefront and chat interface |
| [dataset/](dataset/) | Original catalogue and sample intents |
| [evaluations/](evaluations/README.md) | Evaluation methodology and results |
| [docs/](docs/ARCHITECTURE.md) | Architecture, contracts, readiness and deployment |
| [deploy/](deploy/) | Environment reference template |

## Run locally

Prerequisites are Java 17, PostgreSQL and Node.js 22.12 or newer with npm.
Create a local PostgreSQL database and configure Commerce's datasource settings
in the local environment. Flyway runs pending migrations on startup. The
catalogue importer seeds empty tables with the bundled data.

From the repository root, open four terminals:

```powershell
# Terminal 1 — Commerce
Set-Location commerce-api
.\mvnw.cmd spring-boot:run
```

```powershell
# Terminal 2 — MCP
Set-Location mcp-server
npm ci
npm run dev
```

```powershell
# Terminal 3 — Gemini Agent
Set-Location gemini-agent
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Set the local Gemini API key before starting.
npm start
```

```powershell
# Terminal 4 — Web
Set-Location genie-web
npm ci
npm run dev
```

Open the URL printed by Vite. The default local ports are 8080 for Commerce,
3001 for MCP and 3002 for the agent. On macOS or Linux, use
`./mvnw spring-boot:run` for Commerce and `cd` in place of `Set-Location`.

### Configuration

Safe references are available in [Commerce](commerce-api/.env.example),
[MCP](mcp-server/.env.example), [Agent](gemini-agent/.env.example) and
[Web](genie-web/.env.example). Spring does not load the example file
automatically. The agent's start command loads its optional local `.env`.
Use the local environment for private settings. Frontend `VITE_` values are
public build-time values and must not contain credentials.

The Vite development proxy routes `/api` to Commerce and `/genie-api` to the
agent. See [the free deployment guide](docs/FREE_DEPLOYMENT_GUIDE.md) for
hosted routing, database setup and quota limitations.

## MCP and ordering

The MCP endpoint is `/mcp`. Its tools are `search_restaurants`, `get_menu`,
`add_to_cart`, `view_cart`, `preview_order`, `place_order`,
`track_order` and `cancel_order`. See the
[tool contracts](docs/MCP_COMMERCE_CONTRACT.md) for fields and responses.

Genie calls tools to obtain catalogue and cart data. The user reviews a preview
and explicitly confirms placement. Cancellation also requires confirmation in
the chat flow. Commerce validates food preferences and cart budgets.
Customer identity and profile behavior require independent verification before
public use. See [readiness](docs/FINAL_PROJECT_READINESS.md).

## Tests and evaluation

```powershell
Set-Location commerce-api
.\mvnw.cmd "-Dtest=CartFoodRulesTest,RestaurantSearchServiceTest" test
Set-Location ../mcp-server
npm run build
node --import tsx --test test/commerceTools.test.mjs
Set-Location ../gemini-agent
node --test test/gemini.test.js test/geminiBudget.test.js test/foodConstraints.test.js test/conversationExperience.test.js
Set-Location ../genie-web
npm run build
Set-Location ..
node --test evaluations/test/grading.test.mjs
node evaluations/run.mjs --mode=simulated --limit=40
```

The evaluation command uses scripted model responses and in-memory commerce.
The latest recorded run completed 39 cases, with 20 passed, 1 failed and
18 ungraded. It does not establish live end-to-end success. See
[evaluation instructions](evaluations/README.md) and the
[audit scorecard](docs/FINAL_HACKATHON_AUDIT.md).

## Deployment and limits

The deployment templates target Vercel Hobby, Render Free web services and
Neon Free. Cold starts, quotas and suspensions can interrupt the full journey.
No uptime guarantee or live deployment is established. Review the
[deployment guide](docs/FREE_DEPLOYMENT_GUIDE.md) before publishing.

Delivery ETA uses a fixed-speed distance estimate when coordinates are
available. Order progression is simulated. Live model evaluation, production
behavior and independent security verification remain outstanding.
See [architecture](docs/ARCHITECTURE.md) and
[food ordering rules](docs/FOOD_ORDERING_RULES.md) for details.
