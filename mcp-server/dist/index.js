import express from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { handleStatelessRequest } from "./statelessTransport.js";
import { authMiddleware } from "./authMiddleware.js";
const app = express();
app.use(express.json());
const PORT = 3001;
const COMMERCE_API = "http://localhost:8080";
// Request-specific authentication context
const authContext = new AsyncLocalStorage();
const requestContext = new AsyncLocalStorage();
function getAuthToken() {
    const token = authContext.getStore();
    if (!token) {
        throw new Error("Authentication context is missing.");
    }
    return token;
}
// Forward authenticated requests to Commerce API
async function commerceFetch(path, options = {}) {
    const token = getAuthToken();
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }
    const started = Date.now();
    const method = options.method ?? "GET";
    // Query strings can contain order confirmation tokens.
    const endpoint = path.split("?")[0]
        .replace(/\/restaurants\/[^/]+\/menu$/, "/restaurants/:id/menu")
        .replace(/\/orders\/\d+\/(track|cancel)$/, "/orders/:id/$1");
    try {
        const response = await fetch(`${COMMERCE_API}${path}`, {
            ...options,
            headers,
            signal: AbortSignal.timeout(10_000),
        });
        console.log("Commerce response", { requestId: requestContext.getStore(), method, endpoint, status: response.status, durationMs: Date.now() - started });
        return response;
    }
    catch (error) {
        const timeout = error instanceof Error && error.name === "TimeoutError";
        throw new Error(timeout ? "Commerce API request timed out" : "Commerce API unavailable");
    }
}
async function getError(response) {
    return `Commerce API error: ${response.status}`;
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
// Each stateless HTTP request owns a separate SDK server and transport.
function createMcpServer() {
    const mcpServer = new McpServer({
        name: "twiggy-genie",
        version: "1.0.0",
    });
    // MCP SDK error logging
    mcpServer.server.onerror = (error) => {
        console.error("MCP SDK ERROR:", error);
    };
    // 1. Search Restaurants
    mcpServer.tool("search_restaurants", "Search restaurants by city.", {
        city: z.string().min(1).describe("City to search restaurants in"),
    }, async ({ city }) => {
        console.log("\nSEARCH_RESTAURANTS TOOL INVOKED");
        console.log("JWT context available:", Boolean(authContext.getStore()));
        try {
            console.log("Searching restaurants in:", city);
            const response = await commerceFetch(`/api/restaurants?city=${encodeURIComponent(city)}`);
            console.log("Commerce API status:", response.status);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            const restaurants = await response.json();
            console.log("Restaurant search successful.");
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(restaurants),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 2. Get Menu
    mcpServer.tool("get_menu", "Get the menu of a restaurant.", {
        restaurantId: z.string().min(1),
    }, async ({ restaurantId }) => {
        console.log("\nGET_MENU TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/restaurants/${encodeURIComponent(restaurantId)}/menu`);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 3. Add to Cart
    mcpServer.tool("add_to_cart", "Add a dish to the authenticated user's cart.", {
        dishId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
    }, async ({ dishId, quantity }) => {
        console.log("\nADD_TO_CART TOOL INVOKED");
        try {
            const response = await commerceFetch("/api/cart", {
                method: "POST",
                body: JSON.stringify({ dishId, quantity }),
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 4. View Cart
    mcpServer.tool("view_cart", "View the authenticated user's cart.", {}, async () => {
        console.log("\nVIEW_CART TOOL INVOKED");
        try {
            const response = await commerceFetch("/api/cart");
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 5. Preview Order
    mcpServer.tool("preview_order", "Preview the cart and generate an order confirmation token.", {}, async () => {
        console.log("\nPREVIEW_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch("/api/orders/preview", {
                method: "POST",
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 6. Place Order
    mcpServer.tool("place_order", "Place an order using a valid confirmation token.", {
        confirmationToken: z.string().uuid(),
    }, async ({ confirmationToken }) => {
        console.log("\nPLACE_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders?confirmationToken=${encodeURIComponent(confirmationToken)}`, { method: "POST" });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 7. Track Order
    mcpServer.tool("track_order", "Track an order belonging to the authenticated user.", {
        orderId: z.number().int().positive(),
    }, async ({ orderId }) => {
        console.log("\nTRACK_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders/${orderId}/track`);
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    // 8. Cancel Order
    mcpServer.tool("cancel_order", "Cancel an order that is still eligible for cancellation.", {
        orderId: z.number().int().positive(),
    }, async ({ orderId }) => {
        console.log("\nCANCEL_ORDER TOOL INVOKED");
        try {
            const response = await commerceFetch(`/api/orders/${orderId}/cancel`, {
                method: "PUT",
            });
            if (!response.ok) {
                throw new Error(await getError(response));
            }
            return {
                content: [
                    {
                        type: "text",
                        text: JSON.stringify(await response.json()),
                    },
                ],
            };
        }
        catch (error) {
            return toolError(error);
        }
    });
    return mcpServer;
}
// Authenticated MCP endpoint
// Authenticated MCP endpoint
app.all("/mcp", authMiddleware, async (req, res) => {
    const requestId = randomUUID();
    const started = Date.now();
    res.setHeader("X-Request-Id", requestId);
    const method = typeof req.body?.method === "string" ? req.body.method : "unknown";
    const tool = method === "tools/call" && typeof req.body?.params?.name === "string" ? req.body.params.name : undefined;
    console.log("MCP request", { requestId, method, tool });
    const mcpServer = createMcpServer();
    res.once("close", () => {
        console.log("MCP response closed", {
            requestId,
            status: res.statusCode,
            completed: res.writableFinished,
            durationMs: Date.now() - started,
        });
    });
    try {
        const token = res.locals.authToken;
        console.log("\n--- MCP REQUEST START ---");
        console.log("Method:", req.method);
        console.log("Bearer token received.");
        await requestContext.run(requestId, () => authContext.run(token, () => handleStatelessRequest(mcpServer, req, res)));
        console.log("MCP handleRequest completed.");
        console.log("Response status:", res.statusCode);
        console.log("--- MCP REQUEST END ---\n");
    }
    catch (error) {
        console.error("MCP REQUEST ERROR:", error);
    }
});
// Start server
app.listen(PORT, () => {
    console.log(`Twiggy MCP Server running on http://localhost:${PORT}`);
    console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
});
//# sourceMappingURL=index.js.map