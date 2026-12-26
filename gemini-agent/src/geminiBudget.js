// Process-local request accounting. Reservation is synchronous so concurrent
// callers cannot both take the last slot before the fetch starts.
export class GeminiError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "GeminiError";
  }
}

export class GeminiQuotaError extends GeminiError {
  constructor(message, { retryAfter = null } = {}) {
    super(message);
    this.name = "GeminiQuotaError";
    this.status = 429;
    this.retryAfter = retryAfter;
  }
}

export function positiveSetting(value, fallback, name) {
  if (value === undefined || value === "") return fallback;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error(`${name} must be a positive integer.`);
  return number;
}

// Keep whole exchanges together, including model calls and tool responses.
export function recentConversation(contents, maxTurns) {
  const starts = [];
  contents.forEach((entry, index) => {
    if (entry.role === "user" && entry.parts?.some(part => typeof part.text === "string")) starts.push(index);
  });
  return starts.length > maxTurns ? contents.slice(starts[starts.length - maxTurns]) : contents;
}

export function createGeminiBudget({
  dailyLimit = positiveSetting(process.env.GEMINI_DAILY_REQUEST_LIMIT, 400, "GEMINI_DAILY_REQUEST_LIMIT"),
  minuteLimit = positiveSetting(process.env.GEMINI_RPM_LIMIT, 12, "GEMINI_RPM_LIMIT"),
  now = Date.now,
} = {}) {
  if (!Number.isSafeInteger(dailyLimit) || dailyLimit < 1 ||
      !Number.isSafeInteger(minuteLimit) || minuteLimit < 1) throw new Error("Invalid Gemini request limits.");
  let day;
  let dailyCount = 0;
  let recent = [];
  return {
    reserve() {
      const time = now();
      const today = Math.floor(time / 86400000);
      if (today !== day) {
        day = today;
        dailyCount = 0;
      }
      recent = recent.filter(timestamp => time - timestamp < 60000);
      if (dailyCount >= dailyLimit) {
        throw new GeminiQuotaError("Genie has reached its daily request budget. Please try again after the next UTC day.");
      }
      if (recent.length >= minuteLimit) {
        const seconds = Math.max(1, Math.ceil((recent[0] + 60000 - time) / 1000));
        throw new GeminiQuotaError("Genie is busy. Please wait a minute before trying again.", { retryAfter: seconds });
      }
      dailyCount++;
      recent.push(time);
    },
  };
}
