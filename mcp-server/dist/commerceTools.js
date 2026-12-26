import { z } from "zod";
async function getError(response) {
    const body = await response.json().catch(() => null);
    return response.status === 400 && typeof body?.error === "string"
        ? body.error.slice(0, 500) : `Commerce API error: ${response.status}`;
}
function toolError(error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    console.error("TOOL EXECUTION ERROR:", message);
    return {
        isError: true,
        content: [
            {
                type: "text",
                text: message,
            },
        ],
    };
}
const dishResult = z.object({ id: z.string(), restaurant_id: z.string(), name: z.string(),
    veg_type: z.string().nullable(), jain_friendly: z.boolean().nullable(),
    allergens: z.array(z.string()).nullable(), price: z.number().nullable(), prep_minutes: z.number().nullable() }).passthrough();
const cartResult = z.object({ id: z.number().int(), dishId: z.string(), restaurantId: z.string(),
    quantity: z.number().int(), unitPrice: z.number() }).passthrough();
const orderResult = z.object({ id: z.number().int(), restaurantId: z.string(), status: z.string(),
    totalAmount: z.number(), createdAt: z.string() }).passthrough();
const menuOutput = { data: z.array(dishResult) };
const cartOutput = { data: z.array(cartResult) };
const itemOutput = { data: cartResult };
const orderOutput = { data: orderResult };
const searchOutput = { data: z.array(z.object({
        restaurant: z.object({ id: z.string() }).passthrough(),
        lowestPrice: z.number(), estimatedDeliveryMinutes: z.number().nullable(),
    }).passthrough()) };
const previewOutput = { data: z.object({
        confirmationToken: z.string(), totalAmount: z.number(), expiresAt: z.string(),
    }).passthrough() };
const trackingOutput = { data: z.object({
        orderId: z.number().int(), status: z.string(), totalAmount: z.number(), createdAt: z.string(),
    }).passthrough() };
function jsonResult(data, structuredData = data) {
    return {
        content: [{ type: "text", text: JSON.stringify(data) }],
        structuredContent: { data: structuredData },
    };
}
export function registerCommerceTools(mcpServer, commerceFetch) {
    // 1. Search Restaurants
    mcpServer.registerTool("search_restaurants", { description: "Search open restaurants. Dietary filters match dishes; ETA requires coordinates.",
        outputSchema: searchOutput, inputSchema: {
            city: z.string().min(1).describe("City to search restaurants in"),
            cuisine: z.string().min(1).optional(),
            vegetarian: z.boolean().optional(),
            diet: z.enum(["vegetarian", "nonvegetarian", "jain"]).optional(),
            maxPrice: z.number().positive().optional(),
            minRating: z.number().min(0).max(5).optional(),
            maxEtaMinutes: z.number().int().positive().optional(),
            latitude: z.number().min(-90).max(90).optional(),
            longitude: z.number().min(-180).max(180).optional(),
        } }, async ({ city, ...filters }) => {
        console.log("\nSEARCH_RESTAURANTS TOOL INVOKED");
        try {
            if ((filters.latitude === undefined) !== (filters.longitude === undefined) ||
                (filters.maxEtaMinutes !== undefined && filters.latitude === undefined)) {
                return toolError(new Error("ETA requires both latitude and longitude."));
            }
            if (filters.diet !== undefined && filters.vegetarian !== undefined &&
                filters.vegetarian === (filters.diet === "nonvegetarian")) {
                return toolError(new Error("Diet and vegetarian filters conflict."));
            }
            console.log("Searching restaurants in:", city);
            const query = new URLSearchParams({ city });
            for (const [key, value] of Object.entries(filters)) {
                if (value !== undefined)
                    query.set(key, String(value));
            }
            const hasFilters = Object.values(filters).some(value => value !== undefined);
            const response = await commerceFetch(`/api/restaurants/search?${query}`);
            console.log("Commerce API status:", response.status);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            const restaurants = await response.json();
            console.log("Restaurant search successful.");
            return jsonResult(hasFilters ? restaurants : restaurants.map((match) => match.restaurant), restaurants);
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 2. Get Menu
    mcpServer.registerTool("get_menu", { description: "Get the menu of a restaurant.", outputSchema: menuOutput, inputSchema: {
            restaurantId: z.string().min(1),
        } }, async ({ restaurantId }) => {
        console.log("\nGET_MENU TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/restaurants/${encodeURIComponent(restaurantId)}/menu`);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 3. Add to Cart
    mcpServer.registerTool("add_to_cart", { description: "Add a dish to the authenticated user's cart.", outputSchema: itemOutput, inputSchema: {
            dishId: z.string().min(1),
            quantity: z.number().int().min(1).max(20),
            budget: z.number().positive().max(99999999.99).optional(),
        } }, async ({ dishId, quantity, budget }) => {
        console.log("\nADD_TO_CART TOOL INVOKED");
        try {
            const response = await commerceFetch("/api/cart", {
                method: "POST",
                body: JSON.stringify({ dishId, quantity, budget }),
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 4. View Cart
    mcpServer.registerTool("view_cart", { description: "View the authenticated user's cart.", inputSchema: {}, outputSchema: cartOutput }, async () => {
        console.log("\nVIEW_CART TOOL INVOKED");
        try {
            const response = await commerceFetch("/api/cart");
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 5. Preview Order
    mcpServer.registerTool("preview_order", { description: "Preview the cart and generate an order confirmation token.", outputSchema: previewOutput,
        inputSchema: { budget: z.number().positive().max(99999999.99).optional() } }, async ({ budget }) => {
        console.log("\nPREVIEW_ORDER TOOL INVOKED");
        try {
            const path = budget === undefined ? "/api/orders/preview" : `/api/orders/preview?budget=${encodeURIComponent(budget)}`;
            const response = await commerceFetch(path, {
                method: "POST",
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 6. Place Order
    mcpServer.registerTool("place_order", { description: "Place an order using a valid confirmation token.", outputSchema: orderOutput, inputSchema: {
            confirmationToken: z.string().uuid(),
        } }, async ({ confirmationToken }) => {
        console.log("\nPLACE_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders?confirmationToken=${encodeURIComponent(confirmationToken)}`, { method: "POST" });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 7. Track Order
    mcpServer.registerTool("track_order", { description: "Track an order belonging to the authenticated user.", outputSchema: trackingOutput, inputSchema: {
            orderId: z.number().int().positive(),
        } }, async ({ orderId }) => {
        console.log("\nTRACK_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders/${orderId}/track`);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 8. Cancel Order
    mcpServer.registerTool("cancel_order", { description: "Cancel an order that is still eligible for cancellation.", outputSchema: orderOutput, inputSchema: {
            orderId: z.number().int().positive(),
        } }, async ({ orderId }) => {
        console.log("\nCANCEL_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders/${orderId}/cancel`, {
                method: "PUT",
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return jsonResult(await response.json());
        }
        catch (error) {
            return toolError(error);
        }
    });
}
//# sourceMappingURL=commerceTools.js.map