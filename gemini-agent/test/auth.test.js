import test from "node:test";
import assert from "node:assert/strict";
import { createCommerceAuthenticator } from "../src/auth.js";

test("authenticates a customer through Commerce API", async () => {
  let request;

  const authenticator = createCommerceAuthenticator({
    commerceApiUrl: "http://localhost:8080/",
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        status: 200,
        ok: true,
        json: async () => ({
          userId: "customer-123",
          identityType: "CUSTOMER",
        }),
      };
    },
  });

  const identity = await authenticator.authenticate("test-token");

  assert.deepEqual(identity, {
    userId: "customer-123",
    identityType: "CUSTOMER",
  });

  assert.equal(request.url, "http://localhost:8080/api/auth/me");
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.headers.Authorization, "Bearer test-token");
});

test("authenticates an evaluation identity", async () => {
  const authenticator = createCommerceAuthenticator({
    fetchImpl: async () => ({
      status: 200,
      ok: true,
      json: async () => ({
        userId: "evaluation-123",
        identityType: "EVALUATION",
      }),
    }),
  });

  assert.deepEqual(await authenticator.authenticate("test-token"), {
    userId: "evaluation-123",
    identityType: "EVALUATION",
  });
});

test("rejects invalid or expired tokens", async () => {
  const authenticator = createCommerceAuthenticator({
    fetchImpl: async () => ({
      status: 401,
      ok: false,
    }),
  });

  assert.equal(await authenticator.authenticate("invalid-token"), null);
});

test("rejects missing tokens without calling Commerce API", async () => {
  let called = false;

  const authenticator = createCommerceAuthenticator({
    fetchImpl: async () => {
      called = true;
    },
  });

  assert.equal(await authenticator.authenticate(""), null);
  assert.equal(called, false);
});

test("rejects unexpected identity types", async () => {
  const authenticator = createCommerceAuthenticator({
    fetchImpl: async () => ({
      status: 200,
      ok: true,
      json: async () => ({
        userId: "unknown",
        identityType: "ADMIN",
      }),
    }),
  });

  await assert.rejects(
    authenticator.authenticate("test-token"),
    /invalid identity/i,
  );
});

test("reports Commerce API availability errors", async () => {
  const authenticator = createCommerceAuthenticator({
    fetchImpl: async () => {
      throw new Error("Internal network detail");
    },
  });

  await assert.rejects(
    authenticator.authenticate("test-token"),
    /authentication service is unavailable/i,
  );
});
