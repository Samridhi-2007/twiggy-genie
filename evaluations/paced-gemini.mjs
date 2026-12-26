import { setTimeout as sleep } from 'node:timers/promises'

function setting(name, fallback, maximum) {
  const value = process.env[name]
  if (value === undefined || value.trim() === '') return fallback
  const number = Number(value)
  return Number.isSafeInteger(number) && number >= 0 && number <= maximum ? number : fallback
}

let nextRequestAt = 0
let requestsMade = 0

// Pace model requests, including each turn in a multi-tool conversation.
export function paceGemini(client) {
  const interval = setting('EVAL_REQUEST_INTERVAL_MS', 15000, 3600000)
  const retries = setting('EVAL_MAX_RETRIES', 2, 3)
  const requestBudget = setting('EVAL_MAX_REQUESTS', 20, 1000)
  return {
    async generate(...args) {
      for (let attempt = 0; ; attempt++) {
        if (requestsMade >= requestBudget) {
          const error = new Error('Evaluation Gemini request budget exhausted.');
          error.code = 'EVAL_REQUEST_BUDGET';
          throw error;
        }
        await sleep(Math.max(0, nextRequestAt - Date.now()))
        nextRequestAt = Date.now() + interval
        requestsMade++
        try {
          return await client.generate(...args)
        } catch (error) {
          if (error.status !== 429 || attempt >= retries) throw error
          const header = error.retryAfter
          const seconds = header === null || header === undefined ? NaN : Number(header)
          const delay = Number.isFinite(seconds) ? Math.max(0, seconds * 1000)
            : header ? Math.max(0, Date.parse(header) - Date.now()) : NaN
          const wait = Number.isFinite(delay) ? delay : 30000 * 2 ** attempt
          // Leave long quota waits to the operator instead of hanging indefinitely.
          if (wait > 120000) throw error
          await sleep(wait)
        }
      }
    },
  }
}
