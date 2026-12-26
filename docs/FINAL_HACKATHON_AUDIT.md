# Hackathon audit

Audit date 2026-12-26. This is an engineering estimate, not an official score.
Only observed non-security code and executed tests receive credit. Authentication,
authorization, security configuration and adversarial testing were not reviewed
or tested. A zero for an unassessed category means evidence was not collected.

## Scorecard

| Area | Max | Estimate | Evidence and limitations |
| --- | ---: | ---: | --- |
| Authentication and data model | 10 | 0 | Unassessed. A missing customer food profile was previously reported. No credit for unverified identity flows. |
| Commerce API | 15 | 11 | `RestaurantSearchService.search` applies filters and distance-based ETA; `OrderStatusSimulator.advanceDueOrders` advances stages. Ten isolated search and food-rule tests passed. Real database lifecycle and full ordering were not run. |
| MCP server | 20 | 12 | `mcp-server/src/commerceTools.ts` registers eight tools. Two tests passed through an MCP client with mocked Commerce responses. No live Commerce or external client verification. |
| Agent quality | 20 | 12 | `gemini-agent/src/agent.js` provides bounded orchestration. Twenty-five selected mocked client, budget and conversation tests passed. No live Gemini run or full multi-turn ordering journey was executed. |
| Guardrails | 15 | 5 | `CartFoodRules.validate` checks full-cart totals and invokes food rules; seven unit tests passed. Real checkout and adversarial behavior are unassessed. |
| Evaluations | 10 | 2 | Scripted evaluation completed 39 entries, 20 passed, 1 failed, 18 ungraded. Only 13 distinct texts exist. No live integrated run or measured API cost. |
| Engineering quality | 10 | 7 | Frontend and MCP builds, four local Docker image builds and selected tests passed. Hosted behavior remains unverified. |
| **Total** | **100** | **49** | Conservative evidence-based estimate. |

## Requirement detail

- **M1:** Registration, login, profile and per-customer isolation require separate
  verification. The previously reported missing food profile can block cart
  additions. Evaluation-token compatibility was not exercised.
- **M2:** `commerce-api/src/main/java/com/twiggy/commerce/restaurant/service/RestaurantSearchService.java`
  computes travel using coordinates and a fixed 20 km/h speed. Without coordinates
  ETA is unavailable. Search and food-rule unit tests passed. The scheduled
  simulator is present; a live lifecycle and cancellation were not tested.
- **M3:** `mcp-server/src/commerceTools.ts` defines search, menu, cart, preview,
  placement, tracking and cancellation tools. The SDK client test uses a mocked
  upstream. Live authentication, isolation, confirmation expiry and reuse remain
  unassessed.
- **M4:** `gemini-agent/src/agent.js` and `gemini-agent/src/foodConstraints.js`
  implement orchestration and food constraints. Mocked conversation tests cover
  follow-up edits and clarification. A paid or live model was not called.
- **M5:** `commerce-api/src/main/java/com/twiggy/commerce/cart/service/CartFoodRules.java`
  validates prices, quantities, preferences and budgets. Unit tests passed.
  End-to-end enforcement and adversarial cases remain unverified.
- **M6:** `evaluations/run.mjs` produced
  [simulated results](../evaluations/results/simulated-2026-12-26T15-35-32-646Z.md).
  Graded-only success was 95.2%, with 18 ungraded cases. Constraint checks
  reported zero violations among graded checks only. Unauthorized actions and
  confirmation violations were not graded. Cost and tokens were unavailable.
  The historical `evaluations/results.json` was preserved.

## Reproduce the safe local checks

```powershell
cd commerce-api
.\mvnw.cmd "-Dtest=CartFoodRulesTest,RestaurantSearchServiceTest" test
cd ../mcp-server
npm run build
node --import tsx --test test/commerceTools.test.mjs
cd ../gemini-agent
node --test test/gemini.test.js test/geminiBudget.test.js test/foodConstraints.test.js test/conversationExperience.test.js
cd ..
node --test evaluations/test/grading.test.mjs
node evaluations/run.mjs --mode=simulated --limit=40
```

For frontend UI tests on Windows, set `TWIGGY_VITE_CACHE_DIR` to a new temporary
directory if the development server holds the default Vite cache. Run Vite
server-based tests sequentially to avoid cache contention.

## Unverified work

No live ordering journey, isolated database integration, authentication review,
access-control testing, secret audit or production deployment was performed.
All four Docker images built locally. No containers were deployed or connected
to a database during the image builds.
Full suites were not run. A real M6 run requires an isolated host adapter,
separate test identities, an approved request budget and at least 25 distinct
intents with sufficient grading evidence. See `evaluations/README.md`.
