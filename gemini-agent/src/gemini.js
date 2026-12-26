import { createGeminiBudget, GeminiError, GeminiQuotaError, positiveSetting } from "./geminiBudget.js";
export { GeminiError } from "./geminiBudget.js";

export function validateGeminiContent(content) {
  if (!content || !Array.isArray(content.parts) || !content.parts.length || content.parts.some(part => {
    if (!part || typeof part !== "object" || Array.isArray(part)) return true;
    if (part.functionCall === undefined) return typeof part.text !== "string";
    const call = part.functionCall;
    return !call || typeof call.name !== "string" || !call.name ||
      (call.args !== undefined && (!call.args || typeof call.args !== "object" || Array.isArray(call.args)));
  })) throw new GeminiError("Gemini returned an incomplete response.");
  return content;
}

export function createGeminiClient({
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  timeoutMs = 20000,
  fetchImpl = fetch,
  budget = createGeminiBudget(),
  maxOutputTokens = positiveSetting(process.env.GEMINI_MAX_OUTPUT_TOKENS, 1024, "GEMINI_MAX_OUTPUT_TOKENS"),
  maxInputChars = positiveSetting(process.env.GEMINI_MAX_INPUT_CHARS, 100000, "GEMINI_MAX_INPUT_CHARS"),
} = {}) {
  if (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 1) throw new Error("Invalid Gemini output token limit.");
  if (!Number.isSafeInteger(maxInputChars) || maxInputChars < 1) throw new Error("Invalid Gemini input size limit.");
  return {
    async generate(contents, options = {}) {
      if (!apiKey) throw new GeminiError("Gemini is not configured.");
      if (JSON.stringify(contents).length > maxInputChars) {
        throw new GeminiError("This conversation is too long for Genie. Please start a new chat.");
      }
      const requested = options.generationConfig?.maxOutputTokens;
      const outputLimit = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, maxOutputTokens) : maxOutputTokens;
      const body = JSON.stringify({ contents, ...options, generationConfig: {
        ...options.generationConfig, maxOutputTokens: outputLimit,
      } });
      budget.reserve();
      let response;
      try {
        response = await fetchImpl(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body,
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
      } catch (cause) {
        throw new GeminiError("Gemini is unavailable or timed out.", { cause });
      }
      if (!response.ok) {
        if (response.status === 429) {
          throw new GeminiQuotaError("Genie has reached the provider's request or token limit (429). Please try again later.", {
            retryAfter: response.headers?.get?.("retry-after") ?? null,
          });
        }
        const error = new GeminiError(`Gemini request failed (${response.status}).`);
        error.status = response.status;
        error.retryAfter = response.headers?.get?.("retry-after") ?? null;
        throw error;
      }
      let result;
      try {
        result = await response.json();
      } catch (cause) {
        throw new GeminiError("Gemini returned an incomplete response.", { cause });
      }
      if (result?.promptFeedback?.blockReason) {
        throw new GeminiError("Gemini could not process this message. Try rephrasing it.");
      }
      if (result?.candidates?.[0]?.finishReason === "MAX_TOKENS") {
        throw new GeminiError("Gemini's response was too long. Try a shorter request.");
      }
      return validateGeminiContent(result?.candidates?.[0]?.content);
    },
  };
}

export function conversationContents(messages) {
  return messages.map(({ role, content }) => ({
    role: role === "assistant" ? "model" : "user",
    parts: [{ text: content }],
  }));
}

