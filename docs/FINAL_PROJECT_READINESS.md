# Project readiness

## Verdict

**READY AFTER REMAINING FIXES** is conditional. The repository demonstrates
substantial prototype functionality. It is not yet verified as a complete
end-to-end submission. The scorecard is in
[FINAL_HACKATHON_AUDIT.md](FINAL_HACKATHON_AUDIT.md).

## Baseline and architecture

The working tree already contained substantial uncommitted work. No changes were
discarded, committed or deployed. The root README path is a reparse-point
directory, so it was left untouched.

React browses Commerce directly and sends chat requests to the Gemini Agent.
The agent uses the MCP client, which calls Commerce backed by PostgreSQL. The
source contains eight MCP tool registrations, a scheduled order simulator and
cart validation. The architecture has not been verified against a running
deployed system.

## Requirement status

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| M1 profiles and identities | Unverified | The previously reported account/profile mismatch can prevent cart use. Verify registration and evaluation sessions with an isolated database before the demo. |
| M2 commerce | Partial | Search and food-rule unit tests passed. ETA uses coordinates, straight-line distance and a fixed travel speed. Live order progression and cancellation remain untested. |
| M3 MCP | Partial | Eight tools registered and SDK client tests passed with mocked Commerce. Live client and backend interoperability remain unverified. |
| M4 Genie | Partial | Mocked conversation tests cover edits and clarification. Live Gemini behavior and real multi-turn ordering remain unverified. |
| M5 food constraints | Partial | Cart rule unit tests passed. End-to-end enforcement and security properties remain unassessed. |
| M6 evaluation | Incomplete | The latest scripted simulation has 13 distinct texts, 20 passes, 1 failure and 18 ungraded cases. A live 25-intent run is missing. |

## Product quality

The React source includes discovery, menu, cart, preferences, chat and order
views with loading and empty states. Menu allergen labels now distinguish an
empty list from unavailable metadata. A rendering test passed. Visual inspection
on mobile and desktop and the complete browser journey were not performed.
Cart edits proposed by Genie can rebuild the cart through multiple requests;
this is not atomic. Verify recovery behavior in an isolated demo environment.

## Security assessment

No security review or access-control testing was performed in this pass.
Authentication, ownership, confirmation lifecycle, CORS, secret handling and
adversarial input handling require independent verification. No security
readiness conclusion is made.

## Evaluations

The simulated run completed 39 of 40 dataset entries. One injection case was
excluded. The 95.2% success rate covers graded cases only, with 18 ungraded.
The failed case was ID 5, which returned a refusal where additional confirmation
was expected. Token usage and cost were unavailable. The historical result was
preserved. See [the latest summary](../evaluations/results/simulated-2026-12-26T15-35-32-646Z.md).

## Deployment

`render.yaml` specifies three Free web services. Vercel Hobby and Neon Free
are documented in [the deployment guide](FREE_DEPLOYMENT_GUIDE.md). YAML and
JSON parsing passed in the preceding preparation pass. No resources were
created. All four Docker images built locally. Hosted startup, browser origin
behavior and migrations against Neon have not been verified. Free services can sleep or be suspended
when quotas are exhausted. Vercel Hobby is restricted to personal or
non-commercial use.

## Checks executed

- Commerce selected unit tests: 10 passed.
- MCP TypeScript build: passed. SDK commerce tool tests with mocked upstream:
  2 passed.
- Gemini selected mocked tests: 25 passed.
- Frontend selected UI and service tests: 11 passed. Production build passed.
- Evaluation grading tests: 3 passed. Scripted evaluation completed 39 cases.
- Commerce, MCP, Gemini and frontend Docker image builds passed locally.

Full suites, security tests, live services and the end-to-end ordering journey
were not run. No production data or live orders were touched.

## Remaining blockers and priorities

1. **Critical** — Resolve the previously reported missing customer food profile
   before relying on registered-customer ordering. Verify the result separately.
2. **High** — Complete an isolated real-service ordering demonstration and
   evaluate at least 25 distinct intents with complete evidence.
3. **High** — Obtain independent verification of authentication, ownership,
   confirmation behavior and production configuration.
4. **Medium** — Verify free-tier startup, origin handling, cold starts and
   frontend rewrites after manual deployment.
5. **Low** — Complete a mobile visual walkthrough and review the simulated
   evaluation's failed and ungraded cases.

## Suggested demo sequence

1. Open the frontend and browse an open restaurant and its menu.
2. Set food preferences for a test customer.
3. Ask Genie for a compatible option with a budget.
4. Review the cart and preview, then explicitly confirm in the test environment.
5. Show order tracking and the simulator's status changes.
6. Show MCP tool discovery and explain the limits of the measured evaluations.

Use isolated test data. Do not submit a real customer order for a demo.
