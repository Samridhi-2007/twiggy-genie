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
import { sendToGenie } from "./services/agentService";
import { cuisineTiles } from "./utils/food";
import { readPreferences, writePreferences } from "./utils/preferences";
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

  const token = session?.token;

  const [modal, setModal] = useState("");
  const [modalError, setModalError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const city = preferences.city;
  const setCity = (next) => setPreferences((prev) => ({ ...prev, city: next }));

  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [veg, setVeg] = useState(false);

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
        const data = await commerce.restaurants(city, token, controller.signal);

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
  }, [city, token, refresh, sessionLoading, sessionError]);

  // Vegetarian filter requires an authenticated session.
  useEffect(() => {
    if (!token || !veg || !restaurants.length) return;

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
  }, [veg, restaurants, token]);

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
    if (!token) return;

    setCartLoading(true);
    setCartError("");

    try {
      const items = await commerce.cart(token);

      if (!Array.isArray(items)) {
        throw new Error("Unexpected cart response.");
      }

      setCart(items);

      const ids = [...new Set(items.map((i) => i.restaurantId))];

      const menus = await Promise.all(
        ids.map((id) => commerce.menu(id, token).catch(() => [])),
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
    if (!token) return;

    let active = true;

    commerce
      .cart(token)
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
  }, [token]);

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

  function requireSession() {
    if (token) return true;

    showModal("profile");
    setToast("Start a session to continue.");

    return false;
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
    if (!requireSession()) return;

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
    if (!requireSession()) return;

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
    if (chatBusy) return;

    const next = retry
      ? messages
      : [...messages, { role: "user", content: text }];

    setMessages(next);
    setChatBusy(true);
    setChatError("");

    try {
      const data = await sendToGenie(next, preferences, token);

      setMessages([
        ...next,
        {
          role: "assistant",
          content: data.message,
          recommendations: data.recommendations,
        },
      ]);
    } catch (e) {
      setChatError(messageOf(e));
    } finally {
      setChatBusy(false);
    }
  }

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
      (!veg || vegIds?.has(r.id))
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
    cuisines,
    restaurants: filtered,
    loading:
      sessionLoading ||
      discoveryLoading ||
      (veg && vegIds === null && restaurants.length > 0),
    error: discoveryError,
    open: openMenu,
    retry: () => {
      if (!token) {
        initializeSession().catch(() => {});
      } else {
        setRefresh((n) => n + 1);
      }
    },
    openProfile: () => showModal("profile"),
  };

  return (
    <>
      <Navigation
        page={page}
        navigate={navigate}
        count={cart.reduce((n, i) => n + i.quantity, 0)}
        openCart={openCart}
        openProfile={() => showModal("profile")}
        hasSession={!!session}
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
            hasSession={!!session}
            openProfile={() => showModal("profile")}
          />
        )}

        {page === "genie" && (
          <GenieChat
            messages={messages}
            send={sendMessage}
            busy={chatBusy}
            error={chatError}
            retry={() => sendMessage("", true)}
            clear={() => {
              setMessages([]);
              setChatError("");
            }}
            openMenu={openMenu}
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

      {modal === "profile" && (
        <Preferences
          initial={preferences}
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
          hasSession={!!session}
          openProfile={() => showModal("profile")}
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
