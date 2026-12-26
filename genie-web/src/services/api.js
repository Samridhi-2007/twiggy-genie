const base = (import.meta.env?.VITE_COMMERCE_API_URL || "/api").replace(
  /\/$/,
  "",
);

export async function request(
  path,
  { token, method = "GET", body, signal } = {},
) {
  const response = await fetch(base + path, {
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = data?.detail || data?.message || data?.reason || data?.error;
    const details = Array.isArray(data?.details)
      ? data.details.filter((item) => typeof item === "string")
      : [];
    throw new Error(
      typeof message === "string"
        ? [message, ...details].join(" ")
        : `Request failed (${response.status}).`,
    );
  }
  if (!text) return null;

  if (data !== null) return data;

  if (response.headers.get("content-type")?.includes("json")) {
    throw new Error("The server returned an unreadable response.");
  }

  return text;
}

export const commerce = {
  register: (credentials, signal) =>
    request("/auth/register", { method: "POST", body: credentials, signal }),
  login: (credentials, signal) =>
    request("/auth/login", { method: "POST", body: credentials, signal }),
  restaurants: (city, token, signal) =>
    request(`/restaurants${city ? `?city=${encodeURIComponent(city)}` : ""}`, {
      token,
      signal,
    }),
  searchRestaurants: (filters, token, signal) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
    }
    return request(`/restaurants/search?${query}`, { token, signal });
  },
  menu: (id, token, signal) =>
    request(`/restaurants/${encodeURIComponent(id)}/menu`, { token, signal }),
  session: (preferences) =>
    request("/eval/token", { method: "POST", body: preferences }),
  cart: (token) => request("/cart", { token }),
  add: (dishId, quantity, token) =>
    request("/cart", { token, method: "POST", body: { dishId, quantity } }),
  clear: (token) => request("/cart", { token, method: "DELETE" }),
  preview: (token) => request("/orders/preview", { token, method: "POST" }),
  place: (confirmationToken, token) =>
    request(
      `/orders?confirmationToken=${encodeURIComponent(confirmationToken)}`,
      { token, method: "POST" },
    ),
  track: (id, token) =>
    request(`/orders/${encodeURIComponent(id)}/track`, { token }),
  cancel: (id, token) =>
    request(`/orders/${encodeURIComponent(id)}/cancel`, {
      token,
      method: "PUT",
    }),
};

export const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(value) || 0);
