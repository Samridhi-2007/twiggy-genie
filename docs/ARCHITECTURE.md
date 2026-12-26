# Architecture

```text
React web app ── chat ──> Gemini agent ── generation ──> Gemini API
     │                       │
     │ browsing              └── MCP client ──> MCP server
     │                                               │
     └──────────────────> Commerce API <─────────────┘
                                │
                            PostgreSQL
```

## Commerce

Spring Boot imports the catalogue when the restaurant or dish table is empty. Flyway manages the schema. Search combines restaurant filters with matching dishes. ETA uses straight line travel distance at 20 km/h plus preparation time. A user location is required to calculate it.

Cart additions check restaurant availability and known profile diet and allergen preferences. Checkout repeats these checks. An order preview records the cart snapshot and a time limited confirmation identifier. A scheduled simulator progresses orders through ACCEPTED, PREPARING, OUT_FOR_DELIVERY and DELIVERED. Cancelled orders are excluded from progression.

## MCP and Genie

The MCP server exposes search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order and cancel_order over Streamable HTTP. Genie discovers tool definitions and passes results back to Gemini. Conversation state holds pending actions for explicit user confirmation. Orders above ₹2,000 require an additional confirmation in Genie.

The React chat displays tool progress and confirmation controls. Browsing and cart controls also call Commerce directly. The agent HTTP server requires a host supplied resolver and scoped dependencies.

The agent retains recognized dietary and allergen requests and explicit total price limits across turns. It checks retrieved menu data before adding dishes or proposing edits. Its text parser recognizes a limited set of English phrases and catalogue allergens; structured preferences remain the more reliable input.

## Limitations

- ETA has no road routing or traffic data. The current profile does not supply coordinates automatically.
- Dietary checks use declared allergens and dataset classifications. Accounts without a corresponding food profile have no stored dietary constraints to apply.
- Genie can propose cart changes using a local proposal function. The web app confirms and applies changes through the existing clear and add APIs. This rebuild is not atomic; the app attempts restoration if it fails. External MCP clients still have no individual removal tool.
- The simulator uses elapsed time and is intended for demonstration.
- Evaluation requires a host adapter and measured observations. No live evaluation results or external client verification are included.
