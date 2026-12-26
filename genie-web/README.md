# Twiggy Genie

React and Vite frontend for restaurant discovery, menus, cart, checkout, tracking, and Genie chat.

## Run locally

Start the Commerce API on port 8080 with its PostgreSQL database available. From this directory run

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Open the URL printed by Vite. Use the profile button to set preferences and start an evaluation session through the Commerce API. The session is held in memory and ends when the page reloads.

```powershell
npm run build
npm run lint
npm run preview
```

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_COMMERCE_API_URL` | `/api` | Browser base URL for Commerce API requests |
| `COMMERCE_PROXY_TARGET` | `http://localhost:8080` | Vite development proxy destination |
| `GENIE_PROXY_TARGET` | `http://localhost:3002` | Vite development proxy destination for `/genie-api` |
| `VITE_GENIE_AGENT_URL` | `/genie-api` | Browser base URL for agent requests |

Vite environment values are public. Keep credentials and model keys on the server. In production, configure your host to route `/api` to Commerce, or set the browser base URL to an appropriate deployed API URL. Cross-origin deployments require a compatible server configuration.

## Integrations and current limits

The frontend uses the existing restaurant and menu endpoints, evaluation session endpoint, cart endpoints, order preview and placement, tracking, and cancellation. Orders are placed only after the user confirms the preview.

Commerce supports adding and clearing cart items. Reducing quantities or removing an item requires clearing and rebuilding the cart. The interface asks for confirmation before doing so. These requests are not atomic, so the cart is refreshed after a failure for review.

There is no order history endpoint. The orders screen keeps orders placed or tracked during the current session and can look up an order by ID. Tracking responses do not include restaurant details, so a restaurant name is shown when known from placement.

The included agent host runs with `npm start` from `gemini-agent/`. The frontend posts to `/genie-api/api/chat` through the Vite proxy. The request contains `conversationId`, `message` and `preferences` (`city`, `diet`, `budget`, and `allergens`). The session token accompanies the request. The response is JSON or an NDJSON stream with progress and a final result. A minimal result is

```json
{
  "message": "The agent's response",
  "recommendations": [
    { "restaurantId": "R001", "name": "Restaurant name", "description": "Optional description" }
  ]
}
```

Results may include `cart`, `preview`, `confirmation`, `cartEdit` and `recommendations`. Order and cancellation confirmations are posted to `/api/confirm/order` and `/api/confirm/cancel` with `conversationId` and `confirmationId` after proxy rewriting. Cart edits use the existing Commerce clear and add operations. The agent host must be running for chat to work. See [agent setup](../gemini-agent/README.md).

The Commerce dish model has no category or description fields. Menu filters use the available vegetarian classification. Restaurant vegetarian filtering checks the menus returned by Commerce. Missing allergen information is shown as unavailable. Food photographs are illustrative and do not represent individual restaurants or dishes.

## Photography

Local food photographs are from Unsplash image URLs with IDs `photo-1546069901-ba9599a7e63c`, `photo-1546833999-b9f581a1996d`, `photo-1569718212165-3a8278d5f624`, `photo-1565299624946-b28f40a0ae38`, `photo-1568901346375-23c9450c58cd`, and `photo-1512621776951-a57141f2eefd`.
