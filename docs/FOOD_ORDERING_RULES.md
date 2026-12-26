# Food ordering rules

Commerce checks the complete cart on addition, preview and placement. Totals use current catalogue prices and quantities. A changed catalogue price requires updating the cart before previewing again.

The default limit is the saved evaluation profile budget. An explicit task budget can be sent as `budget` in the add request or as the optional `budget` query parameter on preview. MCP exposes the same optional field on `add_to_cart` and `preview_order`. A preview retains its requested limit for placement. Genie passes an override only when it extracted a budget from the user's message and clears it after placement. Clients should ask the user before increasing a budget.

Diet rules use the catalogue's `veg`, `egg` and `nonveg` classifications. Vegetarian permits `veg`; Jain requires `veg` and `jainFriendly=true`; eggetarian permits `veg` and `egg`; non-vegetarian and Any permit all three. Unknown classifications are rejected. When allergens are specified, missing or unrecognized allergen metadata is rejected. An empty allergen list represents a known list with no listed allergens.

Genie requests a second confirmation above ₹2,000. Changing the cart requires a new preview. These checks apply to profiles available to Commerce; a customer without a saved food profile cannot order until one is available.
