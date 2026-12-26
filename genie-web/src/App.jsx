import { useEffect, useMemo, useRef, useState } from "react";
import { Navigation } from "./components/Navigation";
import { Hero } from "./components/Hero";
import { CuisineBrowse, Discovery } from "./components/Discovery";
import { MenuView } from "./components/MenuView";
import { CartDrawer } from "./components/CartDrawer";
import { Orders } from "./components/Orders";
import { GenieChat } from "./components/GenieChat";
import { Preferences } from "./components/Preferences";
import { Modal, Notice } from "./components/Shared";
import { commerce, money } from "./services/api";
import { confirmGenie, sendToGenie } from "./services/agentService";
import { cuisineTiles } from "./utils/food";
import { readPreferences, writePreferences } from "./utils/preferences";
import { Auth } from "./components/Auth";
import "./App.css";

const readRoute = () => window.location.hash.slice(1) || "home";

const messageOf = (e) =>
  e instanceof TypeError
    ? "Unable to connect. Check that the service is running."
    : e.message || "Something went wrong.";

function App() {
  const [route, setRoute] = useState(readRoute);
  const [preferences, setPreferences] = useState(readPreferences);
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [customer, setCustomer] = useState(null);

  // Prefer customer identity after login.
  // Keep evaluation session for anonymous browsing.
  const token = customer?.token || session?.token;
  const isCustomer = Boolean(customer?.token);

  const [modal, setModal] = useState("");
  const [modalError, setModalError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const city = preferences.city;
  const setCity = (next) => setPreferences((prev) => ({ ...prev, city: next }));

  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [veg, setVeg] = useState(false);
  const [advancedSearch, setAdvancedSearch] = useState(null);
  const advancedVegetarian = Boolean(advancedSearch && veg);

  const [restaurants, setRestaurants] = useState([]);
  const [vegIds, setVegIds] = useState(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [discoveryError, setDiscoveryError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [menu, setMenu] = useState({
    restaurant: null,
    dishes: [],
    loading: false,
    error: "",
  });

  const [cart, setCart] = useState([]);
  const [dishNames, setDishNames] = useState({});
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");

  const [orders, setOrders] = useState([]);
  const [orderError, setOrderError] = useState("");

  const [messages, setMessages] = useState([]);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatProgress, setChatProgress] = useState("");
  const conversationRef = useRef(null);
  const chatLock = useRef(false);
  if (!conversationRef.current) conversationRef.current = crypto.randomUUID();

  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [successOrder, setSuccessOrder] = useState(null);

  const cache = useRef(new Map());
  const busyRef = useRef(false);
  const sessionInitRef = useRef(null);

  // Persist preferences, never persist the JWT.
  useEffect(() => {
    writePreferences(preferences);
  }, [preferences]);

  // Create or reuse an evaluation session.
  async function initializeSession(
    nextPreferences = preferences,
    force = false,
  ) {
    if (!force && sessionInitRef.current) {
      // Reuse an in-progress or successfully initialized request.
    } else {
      setSessionLoading(true);
      setSessionError("");

      const request = commerce.session(nextPreferences).then((result) => {
        if (!result?.token) {
          throw new Error("Session response did not contain a token.");
        }
        return result;
      });

      sessionInitRef.current = request;

      request.catch(() => {
        if (sessionInitRef.current === request) {
          sessionInitRef.current = null;
        }
      });
    }

    const request = sessionInitRef.current;

    try {
      const result = await request;

      if (sessionInitRef.current === request) {
        setSession(result);
        setSessionError("");
      }

      return result;
    } catch (error) {
      if (sessionInitRef.current === request) {
        sessionInitRef.current = null;
        setSessionError(messageOf(error));
      }
      throw error;
    } finally {
      if (sessionInitRef.current === request) {
        setSessionLoading(false);
      }
    }
  }

  // Automatically initialize a session after every page load.
  // The shared promise prevents duplicate requests in StrictMode.
  useEffect(() => {
    initializeSession(readPreferences()).catch(() => {});
    // Startup initialization intentionally runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const update = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };

    window.addEventListener("hashchange", update);

    return () => window.removeEventListener("hashchange", update);
  }, []);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(""), 3500);

    return () => clearTimeout(timer);
  }, [toast]);

  function navigate(next) {
    if (readRoute() === next) {
      window.scrollTo(0, 0);
    } else {
      window.location.hash = next;
    }
  }

  function showModal(name) {
    setModalError("");
    setModal(name);
  }

  function openMenu(id) {
    showModal("");
    navigate(`menu/${encodeURIComponent(id)}`);
  }

  function selectCuisine(name) {
    setCuisine(name);
    setSearch("");
    setVeg(false);
    navigate("explore");
  }

  // Restaurants are fetched only after session initialization.
  useEffect(() => {
    if (!token) {
      if (!sessionLoading && sessionError) {
        setDiscoveryError(`Session initialization failed: ${sessionError}`);
        setDiscoveryLoading(false);
      }
      return;
    }

    const controller = new AbortController();

    setDiscoveryLoading(true);
    setDiscoveryError("");
    setVegIds(null);

    async function load() {
      try {
        const data = advancedSearch
          ? (
              await commerce.searchRestaurants(
                {
                  city,
                  ...advancedSearch,
                  vegetarian: advancedVegetarian || undefined,
                },
                token,
                controller.signal,
              )
            ).map(({ restaurant, lowestPrice, estimatedDeliveryMinutes }) => ({
              ...restaurant,
              lowestPrice,
              estimatedDeliveryMinutes,
            }))
          : await commerce.restaurants(city, token, controller.signal);

        if (!Array.isArray(data)) {
          throw new Error("Unexpected restaurant response.");
        }

        if (controller.signal.aborted) return;

        data.forEach((r) => cache.current.set(r.id, r));
        setRestaurants(data);
      } catch (e) {
        if (!controller.signal.aborted) {
          setRestaurants([]);
          setDiscoveryError(messageOf(e));
        }
      } finally {
        if (!controller.signal.aborted) {
          setDiscoveryLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();
  }, [
    city,
    token,
    refresh,
    sessionLoading,
    sessionError,
    advancedSearch,
    advancedVegetarian,
  ]);

  // Vegetarian filter requires an authenticated session.
  useEffect(() => {
    if (!token || !veg || advancedSearch || !restaurants.length) return;

    const controller = new AbortController();

    Promise.all(
      restaurants.map(async (r) => {
        const dishes = await commerce.menu(r.id, token, controller.signal);

        return Array.isArray(dishes) &&
          dishes.some((d) =>
            ["veg", "vegetarian"].includes(String(d.veg_type).toLowerCase()),
          )
          ? r.id
          : null;
      }),
    )
      .then((ids) => {
        if (!controller.signal.aborted) {
          setVegIds(new Set(ids.filter(Boolean)));
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setVegIds(new Set());
          setToast(messageOf(e));
        }
      });

    return () => controller.abort();
  }, [veg, restaurants, token, advancedSearch]);

  // Menu loading is also gated by authentication.
  useEffect(() => {
    if (!token || !route.startsWith("menu/")) return;

    const id = decodeURIComponent(route.slice(5));
    const controller = new AbortController();

    setMenu({
      restaurant: null,
      dishes: [],
      loading: true,
      error: "",
    });

    async function load() {
      try {
        let restaurant = cache.current.get(id);

        if (!restaurant) {
          const all = await commerce.restaurants("", token, controller.signal);

          restaurant = Array.isArray(all) ? all.find((r) => r.id === id) : null;

          if (restaurant) cache.current.set(id, restaurant);
        }

        if (!restaurant) {
          throw new Error("Restaurant not found.");
        }

        const dishes = await commerce.menu(id, token, controller.signal);

        if (!Array.isArray(dishes)) {
          throw new Error("Unexpected menu response.");
        }

        if (!controller.signal.aborted) {
          setMenu({
            restaurant,
            dishes,
            loading: false,
            error: "",
          });
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setMenu({
            restaurant: null,
            dishes: [],
            loading: false,
            error: messageOf(e),
          });
        }
      }
    }

    load();

    return () => controller.abort();
  }, [route, token]);

  async function loadCart() {
    if (!customer?.token) {
      setCart([]);
      return;
    }

    setCartLoading(true);
    setCartError("");

    try {
      const items = await commerce.cart(customer.token);

      if (!Array.isArray(items)) {
        throw new Error("Unexpected cart response.");
      }

      setCart(items);

      const ids = [...new Set(items.map((i) => i.restaurantId))];

      const menus = await Promise.all(
        ids.map((id) => commerce.menu(id, customer.token).catch(() => [])),
      );

      setDishNames((prev) => ({
        ...prev,
        ...Object.fromEntries(menus.flat().map((d) => [d.id, d.name])),
      }));
    } catch (e) {
      setCartError(messageOf(e));
    } finally {
      setCartLoading(false);
    }
  }

  useEffect(() => {
    if (!customer?.token) {
      setCart([]);
      return;
    }

    let active = true;

    commerce
      .cart(customer.token)
      .then((items) => {
        if (active && Array.isArray(items)) {
          setCart(items);
        }
      })
      .catch((e) => {
        if (active) setCartError(messageOf(e));
      });

    return () => {
      active = false;
    };
  }, [customer?.token]);

  async function runAction(action) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setModalError("");

    try {
      await action();
    } catch (e) {
      const msg = messageOf(e);
      setModalError(msg);
      setToast(msg);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function requireCustomer() {
    if (customer?.token) return true;

    showModal("auth");
    setToast("Please sign in to continue.");

    return false;
  }
  function handleAuthenticated(result) {
    setCustomer(result);

    // Reset data from the previous identity.
    setCart([]);
    setOrders([]);
    setPreview(null);
    setConfirmation(null);
    setSuccessOrder(null);

    clearChat();
    setModal("");
    setToast(`Welcome, ${result.displayName || "back"}!`);
  }

  function logout() {
    setCustomer(null);

    // Clear customer-specific data.
    setCart([]);
    setOrders([]);
    setPreview(null);
    setConfirmation(null);
    setSuccessOrder(null);

    clearChat();
    setModal("");
    setToast("You have been signed out.");
  }

  function savePreferences(form) {
    runAction(async () => {
      const next = {
        ...form,
        budget: Number(form.budget),
      };

      // Create a fresh evaluation session for updated preferences.
      await initializeSession(next, true);

      setPreferences(next);
      setModal("");
      setToast("Preferences saved.");
    });
  }

  function add(dishId, quantity) {
    if (!requireCustomer()) return;

    runAction(async () => {
      await commerce.add(dishId, quantity, token);
      await loadCart();
      setToast("Added to your cart.");
    });
  }

  function openCart() {
    showModal("cart");
    if (token) loadCart();
  }

  function askChange(id, quantity) {
    if (!requireCustomer()) return;
    setConfirmation({
      title: quantity === 0 ? "Remove this item?" : "Update quantity?",
      detail:
        quantity < (cart.find((i) => i.dishId === id)?.quantity || 0)
          ? "The API requires rebuilding the cart to remove items or reduce quantities. If a step fails, review the refreshed cart."
          : "Update this item in your cart.",

      action: async () => {
        const current = cart.find((i) => i.dishId === id);

        if (!current) {
          throw new Error("Cart item is unavailable.");
        }

        if (quantity > current.quantity) {
          await commerce.add(id, quantity - current.quantity, token);
        } else {
          const next = cart
            .map((i) => ({
              dishId: i.dishId,
              quantity: i.dishId === id ? quantity : i.quantity,
            }))
            .filter((i) => i.quantity > 0);

          try {
            await commerce.clear(token);

            for (const item of next) {
              await commerce.add(item.dishId, item.quantity, token);
            }
          } finally {
            await loadCart();
          }
        }

        if (quantity > current.quantity) {
          await loadCart();
        }

        setToast("Cart updated.");
      },
    });

    showModal("confirm");
  }

  function askClear() {
    if (!requireCustomer()) return;
    setConfirmation({
      title: "Clear your cart?",
      detail: "All items will be removed from your cart.",
      action: async () => {
        await commerce.clear(token);
        await loadCart();
        setToast("Cart cleared.");
      },
    });

    showModal("confirm");
  }

  function doConfirm() {
    runAction(async () => {
      await confirmation.action();
      setModal("");
      setConfirmation(null);
    });
  }

  function startPreview() {
    if (!requireCustomer()) return;
    runAction(async () => {
      const data = await commerce.preview(token);

      if (!data?.confirmationToken || data.totalAmount == null) {
        throw new Error("The preview response was incomplete.");
      }

      setPreview(data);
      showModal("checkout");
    });
  }

  function placeOrder() {
    if (!requireCustomer()) return;
    runAction(async () => {
      const order = await commerce.place(preview.confirmationToken, token);

      if (!order?.id) {
        throw new Error(
          "The order response was incomplete. Check your orders before trying again.",
        );
      }

      const restaurantName = cache.current.get(order.restaurantId)?.name;

      const tracked = {
        ...order,
        orderId: order.id,
        restaurantName,
      };

      setOrders((prev) => [
        tracked,
        ...prev.filter((o) => o.orderId !== order.id),
      ]);

      setSuccessOrder(tracked);
      setPreview(null);
      showModal("success");

      await loadCart();
    });
  }

  async function track(id) {
    if (!requireCustomer()) return;

    await runAction(async () => {
      setOrderError("");

      try {
        const order = await commerce.track(id, token);

        setOrders((prev) => [
          {
            ...prev.find((o) => String(o.orderId) === String(id)),
            ...order,
          },
          ...prev.filter((o) => String(o.orderId) !== String(id)),
        ]);
      } catch (e) {
        setOrderError(messageOf(e));
      }
    });
  }

  function askCancel(id) {
    if (!requireCustomer()) return;
    setConfirmation({
      title: "Cancel this order?",
      detail: `Order #${id} can be cancelled while it is still placed.`,

      action: async () => {
        const order = await commerce.cancel(id, token);

        setOrders((prev) =>
          prev.map((o) =>
            o.orderId === id ? { ...o, status: order.status } : o,
          ),
        );

        setToast("Order cancelled.");
      },
    });

    showModal("confirm");
  }

  async function sendMessage(text, retry = false) {
    if (chatLock.current || !token) return;
    chatLock.current = true;
    const conversationId = conversationRef.current;

    const next = retry
      ? messages
      : [
          ...messages.map((m) => ({
            ...m,
            confirmation: undefined,
            cartEdit: undefined,
          })),
          { role: "user", content: text },
        ];

    setMessages(next);
    setChatBusy(true);
    setChatError("");

    try {
      const data = await sendToGenie(
        conversationId,
        retry ? next.at(-1)?.content : text,
        token,
        (progress) => {
          if (conversationRef.current === conversationId)
            setChatProgress(progress.tool.replaceAll("_", " "));
        },
        preferences,
      );
      if (conversationRef.current !== conversationId) return;

      setMessages([
        ...next,
        {
          role: "assistant",
          content: data.message,
          recommendations: data.recommendations,
          cart: data.cart,
          preview: data.preview,
          confirmation: data.confirmation,
          cartEdit: data.cartEdit,
        },
      ]);
      await loadCart();
    } catch (e) {
      if (conversationRef.current === conversationId)
        setChatError(messageOf(e));
    } finally {
      chatLock.current = false;
      setChatBusy(false);
      setChatProgress("");
    }
  }

  async function confirmChat(confirmation) {
    if (
      ["edit", "place", "cancel"].includes(confirmation.type) &&
      !requireCustomer()
    ) {
      return;
    }
    if (chatLock.current || !token) return;
    const conversationId = conversationRef.current;
    chatLock.current = true;
    setChatBusy(true);
    setChatError("");
    if (confirmation.type === "edit") {
      setMessages((prev) =>
        prev.map((m) =>
          m.cartEdit === confirmation.cartEdit
            ? { ...m, cartEdit: undefined }
            : m,
        ),
      );
      try {
        const edit = confirmation.cartEdit;
        const current = await commerce.cart(token);
        const snapshot = (lines) =>
          JSON.stringify(
            lines
              .map(({ dishId, quantity }) => ({ dishId, quantity }))
              .sort((a, b) => a.dishId.localeCompare(b.dishId)),
          );
        if (snapshot(current) !== snapshot(edit.expected))
          throw new Error("The cart changed. Request the edit again.");
        const next = new Map(
          current
            .filter((line) => line.dishId !== edit.dishId)
            .map((line) => [line.dishId, line.quantity]),
        );
        if (edit.quantity > 0) {
          const id = edit.replacementDishId || edit.dishId;
          next.set(id, (next.get(id) || 0) + edit.quantity);
        }
        const fill = async (lines) => {
          for (const [dishId, quantity] of lines) {
            for (let remaining = quantity; remaining > 0; remaining -= 20) {
              await commerce.add(dishId, Math.min(20, remaining), token);
            }
          }
        };
        try {
          await commerce.clear(token);
          try {
            await fill(next);
          } catch (error) {
            try {
              await commerce.clear(token);
              await fill(current.map((line) => [line.dishId, line.quantity]));
            } catch {
              throw new Error("Cart update and restoration failed.");
            }
            throw error;
          }
        } finally {
          await loadCart();
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Cart updated." },
        ]);
      } catch (error) {
        setChatError(
          messageOf(error) + " Review the cart before trying again.",
        );
      } finally {
        chatLock.current = false;
        setChatBusy(false);
      }
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.confirmation?.id === confirmation.id
          ? { ...m, confirmation: undefined }
          : m,
      ),
    );
    try {
      const response = await confirmGenie(conversationId, confirmation, token);
      if (conversationRef.current !== conversationId) return;
      if (response.requiresAdditionalConfirmation) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: response.message,
            confirmation: response.confirmation,
          },
        ]);
        return;
      }
      const { result } = response;
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            confirmation.type === "place"
              ? "Order placed."
              : "Order cancelled.",
          result,
        },
      ]);
      await loadCart();
    } catch (error) {
      if (conversationRef.current === conversationId)
        setChatError(
          messageOf(error) + " Check the order status before retrying.",
        );
    } finally {
      chatLock.current = false;
      setChatBusy(false);
    }
  }

  function clearChat() {
    conversationRef.current = crypto.randomUUID();
    setMessages([]);
    setChatError("");
    setChatProgress("");
  }

  useEffect(() => {
    conversationRef.current = crypto.randomUUID();
    setMessages([]);
    setChatError("");
  }, [token]);

  useEffect(() => {
    if (!isCustomer || !token || route !== "orders" || !orders.length) return;
    let active = true;
    const timer = setInterval(async () => {
      const updates = await Promise.all(
        orders.map(async (order) => {
          if (
            !order.orderId ||
            ["DELIVERED", "CANCELLED"].includes(order.status)
          )
            return null;
          try {
            return await commerce.track(order.orderId, token);
          } catch {
            return null;
          }
        }),
      );
      if (!active) return;
      setOrders((previous) => {
        const next = previous.map((order) => {
          const update = updates.find(
            (item) =>
              item && String(item.orderId ?? item.id) === String(order.orderId),
          );
          return update && update.status !== order.status
            ? { ...order, ...update }
            : order;
        });
        return next.some((order, index) => order !== previous[index])
          ? next
          : previous;
      });
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isCustomer, token, route, orders]);

  function askGenie(text) {
    navigate("genie");
    sendMessage(text);
  }

  const cuisines = useMemo(
    () =>
      [
        ...new Set([
          ...cuisineTiles.map((t) => t.name),
          ...restaurants.map((r) => r.cuisine).filter(Boolean),
        ]),
      ].sort(),
    [restaurants],
  );

  const filtered = restaurants.filter((r) => {
    const term = search.trim().toLowerCase();

    return (
      (!term || `${r.name} ${r.cuisine}`.toLowerCase().includes(term)) &&
      (!cuisine || r.cuisine?.toLowerCase() === cuisine.toLowerCase()) &&
      (!veg || advancedSearch || vegIds?.has(r.id))
    );
  });

  const page = route.startsWith("menu/") ? "menu" : route;

  const discoveryProps = {
    city,
    setCity,
    search,
    setSearch,
    cuisine,
    setCuisine,
    veg,
    setVeg,
    advancedSearch,
    setAdvancedSearch,
    cuisines,
    restaurants: filtered,
    loading:
      sessionLoading ||
      discoveryLoading ||
      (veg && !advancedSearch && vegIds === null && restaurants.length > 0),
    error: discoveryError,
    open: openMenu,
    retry: () => {
      if (!token) {
        initializeSession().catch(() => {});
      } else {
        setRefresh((n) => n + 1);
      }
    },
    openProfile: () => showModal(customer ? "profile" : "auth"),
  };

  return (
    <>
      <Navigation
        page={page}
        navigate={navigate}
        count={cart.reduce((n, i) => n + i.quantity, 0)}
        openCart={openCart}
        openProfile={() => showModal(customer ? "profile" : "auth")}
        hasSession={isCustomer}
      />

      <main className="main-wrap">
        {page === "home" && (
          <>
            <Hero ask={askGenie} />
            <CuisineBrowse
              select={selectCuisine}
              explore={() => {
                setCuisine("");
                navigate("explore");
              }}
            />
            <div className="home-discovery">
              <Discovery {...discoveryProps} />
            </div>
          </>
        )}

        {page === "explore" && <Discovery {...discoveryProps} />}

        {page === "menu" && (
          <MenuView
            key={route}
            {...menu}
            back={() => navigate("explore")}
            add={add}
            busy={busy}
          />
        )}

        {page === "orders" && (
          <Orders
            orders={orders}
            track={track}
            cancel={askCancel}
            busy={busy}
            error={orderError}
            hasSession={isCustomer}
            openProfile={() => showModal(customer ? "profile" : "auth")}
          />
        )}

        {page === "genie" && (
          <GenieChat
            messages={messages}
            send={sendMessage}
            busy={chatBusy}
            progress={chatProgress}
            confirm={confirmChat}
            error={chatError}
            retry={() => sendMessage("", true)}
            clear={clearChat}
            openMenu={openMenu}
            available={Boolean(token)}
            sessionLoading={sessionLoading}
            sessionError={sessionError}
            retrySession={() => initializeSession().catch(() => {})}
          />
        )}

        {!["home", "explore", "menu", "orders", "genie"].includes(page) && (
          <Notice action="Home" onAction={() => navigate("home")}>
            Page not found.
          </Notice>
        )}
      </main>

      <footer className="site-footer">
        <span>Twiggy Genie</span>
        <span>Your cravings. Your rules. Your Genie.</span>
      </footer>
      {modal === "auth" && (
        <Auth
          close={() => setModal("")}
          onAuthenticated={handleAuthenticated}
        />
      )}
      {modal === "profile" && (
        <Preferences
          initial={preferences}
          customer={customer}
          logout={logout}
          hasSession={!!session}
          save={savePreferences}
          close={() => setModal("")}
          busy={busy || sessionLoading}
          error={modalError || sessionError}
        />
      )}

      {modal === "cart" && (
        <CartDrawer
          items={cart}
          names={dishNames}
          loading={cartLoading}
          error={cartError}
          busy={busy}
          close={() => setModal("")}
          change={askChange}
          clear={askClear}
          preview={startPreview}
          hasSession={isCustomer}
          openProfile={() => showModal(customer ? "profile" : "auth")}
        />
      )}

      {modal === "confirm" && confirmation && (
        <Modal title={confirmation.title} onClose={() => setModal("")}>
          <p>{confirmation.detail}</p>

          {modalError && <Notice>{modalError}</Notice>}

          <div className="dialog-actions">
            <button className="outline-button" onClick={openCart}>
              Go to cart
            </button>

            <button className="primary" disabled={busy} onClick={doConfirm}>
              Confirm
            </button>
          </div>
        </Modal>
      )}

      {modal === "checkout" && preview && (
        <Modal title="Review your order" onClose={() => setModal("cart")}>
          <div className="checkout-lines">
            {cart.map((i) => (
              <div className="cart-total" key={i.dishId}>
                <span>
                  {dishNames[i.dishId] || i.dishId} × {i.quantity}
                </span>
                <strong>{money(i.unitPrice * i.quantity)}</strong>
              </div>
            ))}
          </div>

          <div className="cart-total">
            <strong>Final payable</strong>
            <strong>{money(preview.totalAmount)}</strong>
          </div>

          <p className="muted">Confirm to place this order.</p>

          {modalError && <Notice>{modalError}</Notice>}

          <button className="primary full" disabled={busy} onClick={placeOrder}>
            Confirm and place order
          </button>
        </Modal>
      )}

      {modal === "success" && successOrder && (
        <Modal title="Order placed" onClose={() => setModal("")}>
          <p>
            Your order #{successOrder.orderId} has been placed for{" "}
            {money(successOrder.totalAmount)}.
          </p>

          <button
            className="primary full"
            onClick={() => {
              setModal("");
              navigate("orders");
              track(successOrder.orderId);
            }}
          >
            Track order
          </button>
        </Modal>
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}

export default App;
