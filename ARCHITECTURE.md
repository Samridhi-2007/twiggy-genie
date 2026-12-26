# Twiggy Genie Architecture

## 1. Overview

Twiggy Genie is a food discovery and ordering prototype. Customers can browse restaurants and menus in a React storefront or ask Genie to help find food and manage an order. Both paths use the Commerce API for persisted commerce operations. The agent uses the same commerce capabilities exposed through the MCP server.

The project includes dietary and allergen checks, cart budget validation, order previews, explicit confirmation, order tracking and a scheduled status simulator. It is a prototype, and the configuration described here does not establish live deployment availability.

## 2. Technology and responsibilities

| Component | Implementation | Responsibility |
| --- | --- | --- |
| `genie-web` | React, Vite, JavaScript, CSS | Storefront, preferences, cart, order views and chat |
| `gemini-agent` | Node.js, Gemini REST API, MCP TypeScript SDK | Conversation orchestration, tool calls, confirmations and chat HTTP responses |
| `mcp-server` | Node.js, TypeScript, Express, official MCP SDK, Zod | Streamable HTTP MCP endpoint and typed commerce tools |
| `commerce-api` | Java 17, Spring Boot, Spring MVC, Spring Data JPA, Hibernate, Flyway | Commerce endpoints, persistence, business rules and order lifecycle |
| PostgreSQL | Relational database | Catalogue, profiles, accounts, carts, orders and confirmations |
| Gemini API | External model service | Generates responses and proposed function calls |

The Java dependencies and version settings are in `commerce-api/pom.xml`. Node dependencies and scripts are defined in the respective `package.json` files and lockfiles.

## 3. High-level architecture

```mermaid
flowchart LR
    U[User] --> W[React storefront]
    W -->|Commerce HTTP| C[Spring Boot Commerce API]
    W -->|Chat and confirmation HTTP| A[Gemini Agent]
    A -->|Model requests| G[Gemini API]
    A -->|Streamable HTTP MCP| M[MCP server]
    A -->|Commerce identity lookup| C
    M -->|Commerce HTTP| C
    C --> P[(PostgreSQL)]
```

The storefront does not call Gemini directly. The agent requests tool definitions from MCP and sends tool results back to Gemini. The Commerce API owns the data and performs the actual cart and order operations. A separate MCP client can also connect to `/mcp`.

## 4. Component details

### Storefront

`genie-web/src/App.jsx` coordinates hash-based navigation, the current session, cart, order views, modals and chat. `src/services/api.js` wraps Commerce HTTP calls, and `src/services/agentService.js` wraps chat and confirmation calls. The latter reads newline-delimited JSON progress and result events when streaming is available.

`src/components/Discovery.jsx` and `MenuView.jsx` display catalogue data. `CartDrawer.jsx`, `Orders.jsx` and `GenieChat.jsx` present ordering interactions. `Auth.jsx` handles the registration and login form. `Preferences.jsx` and `src/utils/preferences.js` manage the current browser preferences.

At startup, `initializeSession` requests an evaluation session. A signed-in customer session is preferred when present. The customer response is held in React state, so refreshing the page does not restore that customer session. Preferences are saved in browser local storage; the current `savePreferences` creates a new evaluation session. This does not demonstrate persistent editing of a registered customer's database profile.

### Gemini agent

`src/server.js` starts the HTTP server and wires the Commerce identity dependency and session manager. `src/http.js` implements the chat and confirmation routes. Chat accepts a conversation ID, message and optional preferences. It can return JSON or stream NDJSON progress followed by a result or error.

`src/sessionManager.js` keeps conversation instances in process memory, with a capacity limit and idle expiry. `src/agent.js` holds conversation history, pending confirmations and known menu dishes. It discovers tools, builds Gemini function declarations, executes supported calls sequentially and sends results back to the model. Iteration and call limits bound the loop. The session manager restricts the order-related tool set for evaluation identities.

`src/gemini.js` calls the Gemini generate-content API and validates response content. `src/geminiBudget.js` bounds requests per process and trims conversation history. `src/foodConstraints.js` provides additional checks on food preferences and cart totals. Commerce validation remains authoritative.

### MCP server

`mcp-server/src/index.ts` hosts `/mcp` and forwards commerce operations to the configured Commerce API. `src/statelessTransport.ts` uses the official Streamable HTTP server transport for each HTTP request. `src/commerceTools.ts` registers the eight tools and their Zod input and output definitions.

Successful tool results include text JSON and `structuredContent.data`. Search's text representation differs when no filters are supplied, while structured data contains the search matches. Tool failures return an error result. The agent's `src/mcp.js` uses the SDK client, discovers tool schemas and validates arguments before calls.

## 5. MCP tool contract

| Tool | Input | Commerce operation and result |
| --- | --- | --- |
| `search_restaurants` | `city`; optional `cuisine`, `vegetarian`, `diet`, `maxPrice`, `minRating`, `maxEtaMinutes`, `latitude`, `longitude` | `GET /api/restaurants/search`; matches contain restaurant, lowest price and estimated delivery minutes |
| `get_menu` | `restaurantId` | `GET /api/restaurants/{restaurantId}/menu`; dish array |
| `add_to_cart` | `dishId`, integer `quantity` 1–20, optional positive `budget` | `POST /api/cart`; saved cart line |
| `view_cart` | No fields | `GET /api/cart`; cart lines |
| `preview_order` | Optional positive `budget` | `POST /api/orders/preview`; confirmation token, total and expiry |
| `place_order` | UUID `confirmationToken` | `POST /api/orders`; order record |
| `track_order` | Positive integer `orderId` | `GET /api/orders/{orderId}/track`; order ID, status, amount and creation time |
| `cancel_order` | Positive integer `orderId` | `PUT /api/orders/{orderId}/cancel`; updated order |

The exact numeric bounds, optional fields and output schemas are defined in `registerCommerceTools`. Search requires both coordinates for an ETA limit. A model-generated suggestion is not a completed operation. Only a successful Commerce response establishes a cart or order change.

## 6. Commerce API structure

Controllers translate HTTP requests into repository and service calls. Spring Data repositories provide persistence access; service classes implement search, food rules and order transitions.

| Area | Main classes | Routes |
| --- | --- | --- |
| Health | `HealthController` | `GET /api/health` |
| Catalogue | `RestaurantController`, `RestaurantSearchService`, `MenuController` | `GET /api/restaurants`, `GET /api/restaurants/search`, `GET /api/restaurants/{restaurantId}/menu` |
| Cart | `CartController`, `CartFoodRules`, `FoodPreferenceRules`, `RestaurantAvailability` | `GET /api/cart`, `POST /api/cart`, `GET /api/cart/total`, `DELETE /api/cart` |
| Orders | `OrderController`, `OrderService`, `OrderStatusSimulator` | `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders/{orderId}/track`, `PUT /api/orders/{orderId}/cancel` |
| Accounts | `CustomerAuthController`, `CustomerAuthService` | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Evaluation | `EvalTokenController`, `EvalTokenService` | `POST /api/eval/token` |

The API uses request DTOs such as `AddToCartRequest`, `RegisterRequest`, `LoginRequest` and `EvalTokenRequest`. Order preview and tracking have dedicated response classes. `GlobalExceptionHandler` formats several validation and food-constraint errors. Other failures can use Spring's standard error response.

### Identity and request context

The storefront receives a JWT from registration, login or the evaluation-token endpoint and sends it as a bearer token on relevant requests. The Commerce controllers use the current Spring `Authentication` name as the user ID for cart and order operations. `EvalTokenService.createToken` creates a `UserProfile` and requests a token from `JwtService`. Customer accounts and evaluation profiles are separate models. The agent distinguishes customer and evaluation identities in its session handling.

This document describes the application interfaces and data flow. A security assessment of the authentication implementation and deployment configuration was not performed.

### Commerce behavior

`RestaurantSearchService.search` filters open restaurants and matching dishes by city, cuisine, dietary filter, price and rating. With coordinates, ETA combines preparation time with an estimated distance-based travel time.

`CartController.addToCart` resolves the dish, checks restaurant availability, restricts the cart to one restaurant and validates the proposed complete cart. `CartFoodRules.validate` checks the profile, dish compatibility, price, quantity and budget. The default budget is used when the request has no explicit budget.

`OrderService.previewOrder` validates the cart and saves a five-minute confirmation with a cart snapshot and total. `placeOrder` revalidates the cart, checks the stored confirmation and snapshot, saves the order and its items, marks the confirmation used and clears the cart in a transaction. Tracking and cancellation look up the order for the current user. Cancellation is limited to the PLACED state.

## 7. Database architecture

Flyway migrations live in `commerce-api/src/main/resources/db/migration`. V1–V6 create restaurants, dishes, cart items, orders, order items and order confirmations. V7 creates user profiles, V8 customer accounts and V9 adds the confirmation budget limit.

```mermaid
erDiagram
    RESTAURANTS ||--o{ DISHES : contains
    RESTAURANTS ||--o{ CART_ITEMS : referenced_by
    DISHES ||--o{ CART_ITEMS : referenced_by
    RESTAURANTS ||--o{ ORDERS : receives
    ORDERS ||--o{ ORDER_ITEMS : contains
    DISHES ||--o{ ORDER_ITEMS : referenced_by
    RESTAURANTS {
        string id PK
        string city
        boolean is_open
    }
    DISHES {
        string id PK
        string restaurant_id FK
        decimal price
        jsonb allergens
    }
    CART_ITEMS {
        bigint id PK
        string user_id
        string dish_id FK
        string restaurant_id FK
        int quantity
    }
    ORDERS {
        bigint id PK
        string user_id
        string restaurant_id FK
        decimal total_amount
        string status
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        string dish_id FK
        int quantity
    }
    USER_PROFILES {
        string id PK
        string diet
        string city
        decimal budget
        string allergens
    }
    CUSTOMER_ACCOUNTS {
        string id PK
        string normalized_email
        string password_hash
    }
    ORDER_CONFIRMATIONS {
        bigint id PK
        string confirmation_token
        string user_id
        string cart_snapshot
        decimal total_amount
        decimal budget_limit
        datetime expires_at
        boolean used
    }
```

The diagram shows foreign keys defined in the migrations. User IDs on cart, order and confirmation rows are stored as strings, without database foreign keys to either identity table. The account and profile tables are separate. The JPA entities and repositories are under the corresponding `cart`, `menu`, `restaurant`, `order` and `user` packages.

`DatasetImporter` loads classpath `data/restaurants.json` and `data/dishes.json` when the respective tables are empty. It does not reconcile partially populated tables. The source dataset is under `dataset/twiggy_genie_v1`.

## 8. Main user flows

### Registration and browsing

1. The browser creates an evaluation session through `POST /api/eval/token` for initial browsing.
2. The customer can register or log in through the account form. The returned session becomes the active frontend session.
3. The storefront retrieves restaurants and menus from Commerce. Search filters are sent to the search endpoint.

### Chat and discovery

1. `sendToGenie` posts the message and conversation ID to `POST /api/chat` with the current session.
2. The agent asks Gemini for a response using discovered MCP tool declarations.
3. Search and menu results come from Commerce through MCP. The agent returns a message and any progress or confirmation data to the browser.
4. The agent instructs Gemini to ask for clarification when the requested dish, quantity or action is ambiguous. The exact wording and decision depend on the model response.

### Cart and checkout

The storefront can add a dish directly through Commerce. Genie instead requests the menu, checks the selected dish and calls `add_to_cart` through MCP. Cart retrieval uses `view_cart`. Cart edits in the storefront may clear and rebuild the cart when reducing quantity because the API has no per-line update endpoint.

For chat checkout, the agent calls `preview_order`, presents the cart and total, and retains the Commerce confirmation token in pending state. The UI posts the pending confirmation ID to `POST /api/confirm/order` after an explicit action. The agent then calls `place_order`. Totals over ₹2,000 require an additional confirmation in the agent flow. Direct storefront checkout likewise previews before calling the placement endpoint. Cancellation in chat uses `POST /api/confirm/cancel` after a pending cancellation is presented.

The simulator advances orders through PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY and DELIVERED on scheduled ticks. The storefront polls tracked orders while the orders page is open. Eligible cancellation changes the status to CANCELLED.

## 9. Deployment and configuration

`genie-web/vercel.json` defines a Vite build and rewrites `/api/*` to the Render Commerce service and `/genie-api/*` to the Render agent. `render.yaml` describes three Docker web services for Commerce, MCP and the agent. PostgreSQL is provisioned separately; the intended managed deployment uses Neon. The checked-in files describe configuration, and live service connectivity and database availability are **Not verified in the current codebase**.

```mermaid
flowchart LR
    V[Vercel frontend] -->|/api| C[Render Commerce]
    V -->|/genie-api| A[Render Gemini Agent]
    A --> M[Render MCP]
    A --> C
    M --> C
    C --> N[(Neon PostgreSQL)]
    A --> G[Gemini API]
```

The Vercel rewrites contain public service destinations. Render environment settings supply the database connection and application configuration. Relevant variable names include `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `APP_JWT_SECRET`, `COMMERCE_API_URL`, `MCP_SERVER_URL`, `GEMINI_API_KEY` and `GEMINI_MODEL`. No credential values are included here.

Local Vite development proxies `/api` to `COMMERCE_PROXY_TARGET` and `/genie-api` to `GENIE_PROXY_TARGET`. The browser can also use `VITE_COMMERCE_API_URL` and `VITE_GENIE_AGENT_URL` as base URLs. The default local service ports are 8080, 3001, 3002 and 5173 for Commerce, MCP, agent and web respectively.

## 10. Limitations

- Render free services may sleep and experience cold starts. Configuration alone does not guarantee uptime.
- Agent conversation history, pending actions and request budgets are process-local. Restarts lose them, and multiple instances do not share them.
- The current preference UI uses browser storage and creates an evaluation session when saved. Registered-customer profile editing and synchronization are not established by this UI.
- The frontend order list is maintained in component state. The exposed tracking route retrieves an individual order; a full order-history endpoint is not listed here.
- ETA is a prototype estimate. The catalogue has no independently verified live inventory feed.
- Gemini availability, quotas and actual model behavior depend on the external service. Simulated evaluations do not establish live end-to-end success.
- Live deployment, complete database migration state and production end-to-end behavior were not verified for this document.
