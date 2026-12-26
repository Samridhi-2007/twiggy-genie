# Development baseline

## Git

- Branch `main`, latest commit `e49450e` (working prototype checkpoint), preceded by `c98b270`.
- Working tree is dirty: 21 modified entries and 23 untracked entries in the short status listing. Untracked directories count as single entries.
- Existing changes span Commerce, MCP, the frontend, Gemini agent, evaluations and documentation. New database migration and application files are present. Generated MCP `dist` files are modified.
- No checkpoint commit was made. Existing changes were preserved.

## Checks

| Check | Result |
| --- | --- |
| `genie-web`: `npm test` | 9 passed, 0 failed |
| `genie-web`: `npm run lint` | Passed |
| `genie-web`: `npm run build -- --outDir <temporary directory>` | Passed |
| `gemini-agent`: `node --test test/gemini.test.js test/geminiBudget.test.js` | 19 passed, 0 failed |
| `mcp-server`: `npm exec -- tsc --noEmit` | Passed |

The full backend and agent suites were not run. Commerce integration tests can require a database, and the MCP test script builds into the project output directory. No database migrations or data changes were requested or run. Live end-to-end ordering was not verified.

## Configuration and features

- Vite proxies `/api` to `COMMERCE_PROXY_TARGET` (default `http://localhost:8080`) and `/genie-api` to `GENIE_PROXY_TARGET` (default `http://localhost:3002`), stripping the latter prefix.
- Frontend configuration includes `VITE_COMMERCE_API_URL` and `VITE_GENIE_AGENT_URL`. Agent configuration includes `GEMINI_API_KEY`, `GEMINI_MODEL`, `COMMERCE_API_URL`, `MCP_SERVER_URL`, `PORT` and `HOST`. Values of credentials are omitted.
- The source tree contains restaurant discovery, menus, cart and order flows, MCP tools and Gemini chat orchestration. Passing local checks do not establish live integration success.
- The root `README.md` is a directory with the Windows reparse-point attribute. PowerShell did not report a link target; do not replace it until its OneDrive metadata is understood.
- No project-level Docker, Compose, Render, Vercel, Railway, Fly or GitHub Actions deployment files were found in the Git file listing outside dependencies.

## Risks before implementation

- Review and organize the existing changes before committing. Local environment files and dependency directories require particular care when staging.
- Database migrations and generated outputs are already among the changes. Preserve them and coordinate any future database testing with an isolated environment.
- Confirm the live service startup and external Gemini configuration separately. Local mocked checks cannot establish deployment readiness.
