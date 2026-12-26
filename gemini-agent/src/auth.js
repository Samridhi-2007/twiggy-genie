export function createCommerceAuthenticator({
  commerceApiUrl = process.env.COMMERCE_API_URL || "http://localhost:8080",
  fetchImpl = fetch,
  timeoutMs = 5000,
} = {}) {
  const baseUrl = commerceApiUrl.replace(/\/+$/, "");

  return {
    async authenticate(token) {
      if (typeof token !== "string" || !token.trim()) {
        return null;
      }

      let response;

      try {
        response = await fetchImpl(`${baseUrl}/api/auth/me`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token.trim()}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new Error("Commerce authentication service is unavailable.");
      }

      if (response.status === 401 || response.status === 403) {
        return null;
      }

      if (!response.ok) {
        throw new Error("Commerce authentication service is unavailable.");
      }

      let identity;

      try {
        identity = await response.json();
      } catch {
        throw new Error("Commerce authentication returned an invalid response.");
      }

      if (
        !identity ||
        typeof identity.userId !== "string" ||
        !identity.userId.trim() ||
        !["CUSTOMER", "EVALUATION"].includes(identity.identityType)
      ) {
        throw new Error("Commerce authentication returned an invalid identity.");
      }

      return {
        userId: identity.userId,
        identityType: identity.identityType,
      };
    },
  };
}
