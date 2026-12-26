import test from "node:test";
import assert from "node:assert/strict";
import { commerce } from "../src/services/api.js";

test("cart reports food constraint errors returned in the error field", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "Dish conflicts with your food preferences." }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });

  try {
    await assert.rejects(commerce.add("D0177", 1, "test-token"), {
      message: "Dish conflicts with your food preferences.",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("cart reports validation details", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({
      error: "Validation failed",
      details: ["quantity: Quantity must be at least 1"],
    }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });

  try {
    await assert.rejects(commerce.add("D0177", 0, "test-token"), {
      message: "Validation failed quantity: Quantity must be at least 1",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("register posts credentials to the customer auth endpoint", async () => {
  const originalFetch = globalThis.fetch;
  let call;
  globalThis.fetch = async (...args) => {
    call = args;
    return new Response(JSON.stringify({ token: "jwt", userId: "customer-1" }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const credentials = {
      displayName: "Sam",
      email: "sam@example.com",
      password: "secure-pass-123",
    };
    const result = await commerce.register(credentials);

    assert.equal(call[0], "/api/auth/register");
    assert.equal(call[1].method, "POST");
    assert.equal(call[1].headers["Content-Type"], "application/json");
    assert.equal(call[1].headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(call[1].body), credentials);
    assert.deepEqual(result, { token: "jwt", userId: "customer-1" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("login posts credentials and reports API errors", async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  let call;
  globalThis.fetch = async (...args) => {
    call = args;
    return new Response(JSON.stringify({ detail: "Invalid credentials." }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const credentials = { email: "sam@example.com", password: "secure-pass-123" };
    await assert.rejects(commerce.login(credentials, controller.signal), {
      message: "Invalid credentials.",
    });
    assert.equal(call[0], "/api/auth/login");
    assert.equal(call[1].method, "POST");
    assert.equal(call[1].signal, controller.signal);
    assert.deepEqual(JSON.parse(call[1].body), credentials);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
