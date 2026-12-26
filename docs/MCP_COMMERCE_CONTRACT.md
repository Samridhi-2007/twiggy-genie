# Commerce tool contracts

The MCP tools return JSON in a text content block for existing clients and expose data through `structuredContent.data`. Tool input and output schemas are available through `tools/list`.

| Tool | Input | Structured data |
| --- | --- | --- |
| `search_restaurants` | `city`, optional `cuisine`, `diet`, `vegetarian`, `maxPrice`, `minRating`, `maxEtaMinutes`, `latitude`, `longitude` | Array of `{ restaurant, lowestPrice, estimatedDeliveryMinutes }`. ETA can be null. |
| `get_menu` | `restaurantId` | Dish array with `id`, `restaurant_id`, `name`, `veg_type`, `jain_friendly`, `allergens`, `price`, `prep_minutes`. |
| `add_to_cart` | `dishId`, `quantity`, optional `budget` | Cart item with `id`, `dishId`, `restaurantId`, `quantity`, `unitPrice`. |
| `view_cart` | None | Array of cart items. |
| `preview_order` | Optional `budget` | `confirmationToken`, `totalAmount`, `expiresAt`. |
| `place_order` | `confirmationToken` | Order with `id`, `restaurantId`, `status`, `totalAmount`, `createdAt`. |
| `track_order` | `orderId` | `orderId`, `status`, `totalAmount`, `createdAt`. |
| `cancel_order` | `orderId` | Updated order. |

Search text content retains the earlier restaurant-only array when no filters are supplied. Filtered text contains match objects. Structured search results always contain match objects. Extra commerce fields may be present.

`diet` accepts `vegetarian`, `nonvegetarian`, or `jain`. The legacy `vegetarian=true` selects `veg` dishes and `vegetarian=false` selects `nonveg` dishes. Egg dishes match neither of these filters. Jain requires `veg` and `jain_friendly=true`. Omit both fields to include all eligible dishes. Conflicting filters are rejected. Filters apply to dishes within each open restaurant, and price and ETA must match the same dish.

The dataset has restaurant-level `is_open` but no per-dish stock or availability field. Search excludes closed restaurants. It cannot establish whether an individual dish is in stock. Open hours are descriptive and are not evaluated as a live schedule.
