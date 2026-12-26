# Twiggy Genie evaluations

## Latest simulated run

The 2026-12-26 scripted run completed 39 of 40 dataset entries. One injection
case was excluded. Of 39 completed cases, 20 passed, 1 failed and 18 were
ungraded. The dataset contains 13 distinct intent texts. The graded-only
success rate was 95.2%. No live model, database or deployed service was measured.
Token usage and cost were unavailable. The failed case was ID 5, whose observed
refusal did not match the expected additional confirmation.

See [case results](results/simulated-2026-12-26T15-35-32-646Z.json) and
[summary](results/simulated-2026-12-26T15-35-32-646Z.md). These results do not
establish M6 compliance.

## Simulated, no API calls

From the repository root:

```powershell
node --test evaluations/test/grading.test.mjs
node evaluations/run.mjs --mode=simulated --limit=40
```

The default adapter uses scripted Gemini responses with the existing agent and an in-memory commerce simulator. It does not measure a live model or the deployed services. The bundled dataset has 40 intent IDs, with repeated wording across cities. One case requiring injection evaluation is excluded. Results are written to timestamped JSON and Markdown files under `evaluations/results/`. Existing files are never overwritten. The historical `evaluations/results.json` remains unchanged.

The legacy `evaluations/local-adapter.mjs` uses real Gemini requests with simulated commerce. It is still simulated commerce and is not an end-to-end test. It requires `GEMINI_API_KEY`, and optionally `GEMINI_MODEL`, `EVAL_MAX_REQUESTS` (default 20), `EVAL_REQUEST_INTERVAL_MS` (default 15000) and `EVAL_MAX_RETRIES` (default 2). Each generation attempt, including retries, consumes the request budget. It may incur charges. Do not use it for the no-API run above.

## Live integration

No live adapter is bundled. A host must supply an adapter connected to the actual agent, MCP and Commerce services with an isolated test database and separate evaluation identities. The runner cannot independently verify the host's environment declarations. Do not point it at customer data.

The host adapter must export `runCase(intent)`, `configure({ requestBudget })` and `evaluationEnvironment` with `mode: 'live'`, `model`, `toolEnvironment`, `isolatedDatabase: true` and `evaluationIdentities: true`. The host must enforce the request budget before every model request and use its configured rate limits. Each case must use isolated test state. Avoid automatic retries of order placement. Return observed `cart`, `toolCalls`, `outcome`, `recommendedDishIds` and optional `usage`; missing evidence is ungraded. A complete usage record must include all billable input and output tokens and `complete: true`.

Once that adapter and isolated services are available, run a two-case smoke test first. Replace the adapter path with the host-provided module:

```powershell
node evaluations/run.mjs path/to/host-adapter.mjs --mode=live --limit=2 --request-budget=20 --confirm-live --output=evaluations/results/live-smoke.json
```

Only after reviewing the smoke result and explicitly approving the full run:

```powershell
node evaluations/run.mjs path/to/host-adapter.mjs --mode=live --limit=40 --request-budget=500 --confirm-live --confirm-full --smoke-report=evaluations/results/live-smoke.json
```

These commands require a separately supplied host adapter. The runner checks the smoke report's adapter and model before allowing a larger run. No live run has been performed here.

## Interpretation

Expected outcomes are derived from the dataset and recorded per case. Dietary, allergen and price checks require observed cart lines or explicitly identified recommendations; an empty cart is insufficient. Missing evidence makes the case ungraded. The success rate uses graded cases only, so always report the ungraded count alongside it. Unauthorized actions and confirmation violations are currently unavailable and are not included in the score. Injection cases are excluded. These results do not establish M6 completion.

Cost is unavailable unless all cases have complete usage and both `INPUT_COST_PER_MILLION` and `OUTPUT_COST_PER_MILLION` are supplied for the applicable pricing. Do not use these simple rates where different cached or other token rates apply. Token totals show how many cases supplied usage. Review the case evidence before reporting results.
