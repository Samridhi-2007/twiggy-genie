# Twiggy Genie

React and Vite frontend for restaurant discovery, menus, cart, checkout, tracking, and Genie chat.

## Run locally

Start the Commerce API on port 8080 with its PostgreSQL database available. From this directory run

```powershell
npm install
Copy-Item .env.example .env.local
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
| `VITE_GENIE_AGENT_URL` | Empty | Optional URL of a frontend compatible agent backend |

Vite environment values are public. Keep credentials and model keys on the server. In production, configure your host to route `/api` to Commerce, or set the browser base URL to an appropriate deployed API URL. Cross-origin deployments require a compatible server configuration.

## Integrations and current limits

The frontend uses the existing restaurant and menu endpoints, evaluation session endpoint, cart endpoints, order preview and placement, tracking, and cancellation. Orders are placed only after the user confirms the preview.

Commerce supports adding and clearing cart items. Reducing quantities or removing an item requires clearing and rebuilding the cart. The interface asks for confirmation before doing so. These requests are not atomic, so the cart is refreshed after a failure for review.

There is no order history endpoint. The orders screen keeps orders placed or tracked during the current session and can look up an order by ID. Tracking responses do not include restaurant details, so a restaurant name is shown when known from placement.

No frontend agent HTTP endpoint was present in the repository. Set `VITE_GENIE_AGENT_URL` to a backend that runs Gemini and invokes MCP. The frontend sends a JSON POST with `messages` (objects with `role` and `content`) and `preferences` (`city`, `diet`, `budget`, and `allergens`). When a session exists, the request includes its bearer token. The expected response is

```json
{
  "message": "The agent's response",
  "recommendations": [
    { "restaurantId": "R001", "name": "Restaurant name", "description": "Optional description" }
  ]
}
```

Recommendations are optional. Dish recommendations can also include `dishId` and `price` alongside the restaurant ID. The agent backend is responsible for tool execution and for requiring explicit confirmation before placing an order. With no endpoint configured, chat shows a connection message.

The Commerce dish model has no category or description fields. Menu filters use the available vegetarian classification. Restaurant vegetarian filtering checks the menus returned by Commerce. Missing allergen information is shown as unavailable. Food photographs are illustrative and do not represent individual restaurants or dishes.

## Photography

Local food photographs are from Unsplash image URLs with IDs `photo-1546069901-ba9599a7e63c`, `photo-1546833999-b9f581a1996d`, `photo-1569718212165-3a8278d5f624`, `photo-1565299624946-b28f40a0ae38`, `photo-1568901346375-23c9450c58cd`, and `photo-1512621776951-a57141f2eefd`.
