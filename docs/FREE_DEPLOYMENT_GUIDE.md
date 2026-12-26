# Free-tier deployment

Provider documentation checked on 2026-12-26. Plans and quotas can change.
This is a hobby/demo deployment, with no uptime guarantee. Nothing has been
deployed by preparing these files.

## Decision for 30–31 December 2026

**The current configuration cannot guarantee that the full app works
immediately whenever an evaluator opens it.** It targets $0 within quotas,
with cold starts and suspension risk. No public deployment or live end-to-end
check was performed for this review.

The least disruptive option is the existing Vercel Hobby + three Render Free
web services + Neon Free setup. Use it for the demo if evaluators can tolerate
startup delays. Rehearse before the dates and check the workspace and database
usage dashboards. If immediate warm responses are a hard requirement, the
current setup does not meet it. Consider the conditional VM option below only
if it can be provisioned and rehearsed in time. There is no verified $0 uptime
guarantee for this project.

## Current topology and limits

Vercel serves the Vite build and rewrites `/api/` to Commerce and
`/genie-api/` to Gemini. Gemini calls the MCP service at `/mcp`; MCP calls
Commerce, which uses Neon PostgreSQL. Browsing also calls Commerce directly.
The two `.example.invalid` destinations in `genie-web/vercel.json` must be
replaced with the real origins before deployment. The Blueprint uses public
Render URLs because Free web services cannot receive private network traffic.

The source wiring is present. `genie-web/src/services/agentService.js` calls
`/genie-api/api/chat` by default, the agent uses `MCP_SERVER_URL`, and
`mcp-server/src/commerceTools.ts` calls Commerce endpoints using the configured
Commerce origin. Commerce uses `SPRING_DATASOURCE_URL` for PostgreSQL.
Set the MCP URL to the public origin plus `/mcp` and the Commerce URL to its
origin. The source wiring and earlier mocked tests do not prove that the live
chain works. The checked-in placeholders and unset hosting variables prevent
the configuration from working as-is.

- [Render Free](https://render.com/docs/free) provides **750 running instance
  hours per workspace per calendar month**, shared across services. Three
  continuously running services consume three hours per wall-clock hour.
  The two full days from 30 December 00:00 to 1 January 00:00 require about
  **144 instance-hours** if all three stay running, in addition to earlier
  December usage and any other services. Three running for all 31 days would
  require 2,232 hours. Exhaustion suspends all Free web services until the next
  month. The allowance resets monthly; check the actual remaining balance.
- Each service sleeps after 15 minutes without inbound traffic. Wake-up takes
  about a minute and Render may restart a service at any time. A chain of cold
  services can exceed the frontend's 65-second chat timeout and the agent's
  10-second MCP request timeout. The Gemini client also has a 20-second timeout.
  Vercel [external rewrites](https://vercel.com/docs/limits) have a 120-second
  limit. A landing page loading successfully does not prove chat or ordering works.
- Render can suspend services for unusually high outbound traffic, including
  Neon and external API calls. Free services have ephemeral filesystems and
  cannot scale beyond one instance. Render can bill supplementary bandwidth
  and build minutes when a payment method is present; without one it suspends
  services or builds as described in its free-tier docs. Keep the workspace
  on its no-payment setup if available and check usage before building.
  The [build pipeline](https://render.com/docs/build-pipeline) counts Docker
  builds against the workspace allowance.
- [Neon Free](https://neon.com/docs/introduction/plans) provides persistent
  PostgreSQL storage, 100 CU-hours, 1 GB storage and 5 GB public transfer per
  project per monthly period (20 GB storage across the account). Compute scales
  to zero after five idle minutes. Storage survives compute sleep. Exhausting
  compute or transfer suspends project compute until the next period; storage
  exhaustion blocks operations needing more space. No free-plan uptime SLA is
  listed. Check usage and backup status before the demo.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby) includes 100 GB fast data
  transfer and 10 GB fast origin transfer. Most exceeded limits pause the
  affected feature. [Hobby terms](https://vercel.com/legal/terms) restrict it to
  personal or non-commercial use.
- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) is separate
  from hosting. Free access and quotas depend on model, region and project.
  `render.yaml` currently specifies `gemini-2.5-flash`, which Google lists as
  deprecated and automatically routed to `gemini-3.5-flash-lite`. Prefer the
  explicit replacement if available on your free project, and confirm its
  [pricing](https://ai.google.dev/gemini-api/docs/pricing) and
  [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits). Do not
  enable billing for this $0 setup. Free-tier data terms differ.

## Can the services be combined?

Yes, as a deployment design. One container could run the three existing
processes on separate loopback ports behind a single HTTP gateway. The agent
would call the MCP process on its internal `/mcp` URL, and MCP would call
Commerce. The gateway would route `/api/`, `/genie-api/` and `/mcp`, preserving
streaming. PostgreSQL would remain on Neon. This keeps MCP as a real protocol
service and allows external clients to use the public `/mcp` route.

One running instance would use 48 hours over the two days instead of 144,
and remove separate backend wake-ups. A single continuously running instance
would use 744 hours in a 31-day month, leaving only six hours of the shared
allowance if nothing else used it. It still sleeps after inactivity. The
combined Java and two Node processes would share one Free instance's memory
and CPU. Startup, concurrent traffic and graceful process handling would need
measurement. A crash or restart affects all three. **This combined image and
gateway are not implemented or tested in this repository.** Avoid a last-minute
consolidation without a successful rehearsal.

## Other $0 availability option

An [Oracle Cloud Always Free VM](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
is a possible warm-host alternative if an eligible shape is available in the
home region. The documented A1 allowance is 1,500 OCPU-hours and 9,000 GB-hours
per month, equivalent to 2 OCPUs and 12 GB total. Check eligibility and all
resource limits in the console before creating anything. A VM can run the
three existing services continuously with Neon, without Render's idle sleep.
It requires manual host maintenance, a reachable HTTPS endpoint, process
supervision and ARM-compatible images. Capacity may be unavailable, and Oracle
can reclaim idle Always Free instances after a seven-day utilization window.
This is not an uptime guarantee. No VM configuration is included here.

[Koyeb Free](https://www.koyeb.com/docs/reference/instances) offers one 512 MB,
0.1 vCPU instance per organization, sleeping after one hour idle. It cannot
host three separate free services in one organization and is not an always-on
solution. Its [scale-to-zero behavior](https://www.koyeb.com/docs/run-and-scale/scale-to-zero)
also requires a cold start after sleep. Neither alternative establishes
guaranteed availability for these dates.

Create accounts at [GitHub](https://github.com/), [Render](https://render.com/),
[Neon](https://neon.com/) and [Vercel](https://vercel.com/). Obtain a Gemini API
key in [Google AI Studio](https://aistudio.google.com/).

## 1. Prepare the repository

Review the changes locally. Keep real environment files out of Git. Connect
your GitHub repository to Render from **New → Blueprint**, and select the
branch containing `render.yaml`. Review the proposed resources before applying:
there must be three Free web services and no paid resources. If a previous
Blueprint already exists, inspect its resources before syncing; this file uses
new service names. Do not approve any paid plan or add-on.

## 2. Create the database

In Neon, create a Free project near the Render region. Copy the connection
details from the Neon console. In Commerce set these environment variables:

| Variable | Value |
| --- | --- |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://HOST/DATABASE?sslmode=require` |
| `SPRING_DATASOURCE_USERNAME` | Neon database role |
| `SPRING_DATASOURCE_PASSWORD` | Neon database password |
| `APP_JWT_SECRET` | Existing application signing secret |

Use the actual Neon host and database, without credentials in the JDBC URL.
Neon requires TLS. The Java JDBC driver uses its own parameter names; omit the
libpq `channel_binding` query parameter from a copied connection string.
See [Neon connection guidance](https://neon.com/docs/connect/connect-securely).
The Blueprint sets Flyway on and schema validation on. Startup runs pending
migrations and the existing dataset importer seeds empty tables. Do not drop
or recreate an existing database on redeploy. Back up existing data first.
The importer does not repair partially populated tables.

After startup, use the Neon SQL editor for read-only checks:

```sql
SELECT count(*) FROM restaurants;
SELECT count(*) FROM dishes;
SELECT version, success FROM flyway_schema_history ORDER BY installed_rank;
```

A fresh seed should contain 120 restaurants and 3,000 dishes.

## 3. Deploy the backends in order

The Blueprint prompts for values marked `sync: false`. Set Commerce's database
variables and signing secret as above. Its port, Flyway settings and logging
defaults are in `render.yaml`. Commerce health is `https://COMMERCE-HOST/api/health`.

After Commerce is healthy, set `COMMERCE_API_URL` on the MCP service to the
Commerce HTTPS origin, without a trailing slash. Deploy MCP and use its public
`https://MCP-HOST/mcp` endpoint with an MCP client. Render uses TCP readiness
checks for MCP and Gemini; neither currently exposes a dedicated HTTP health
route. A listening port alone does not verify the tool workflow.

For the Gemini service set:

| Variable | Value |
| --- | --- |
| `COMMERCE_API_URL` | Commerce HTTPS origin |
| `MCP_SERVER_URL` | MCP HTTPS origin followed by `/mcp` |
| `GEMINI_API_KEY` | Your AI Studio key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` if available on your free project |
| `HOST` / `PORT` | `0.0.0.0` / `10000`, set by Blueprint |

If creating the Blueprint starts services before their URLs are known, fill
in the URLs after Commerce and MCP are live, then manually deploy the affected
services. No live endpoints are provisioned by this repository.

## 4. Deploy the frontend

In Vercel choose **Add New → Project**, import the GitHub repository and set
**Root Directory** to `genie-web`. Select the Vite preset, `npm ci` install,
`npm run build` build and `dist` output. Remain on Hobby.

Before deploying, replace the two `.example.invalid` destinations in
`genie-web/vercel.json` with the actual HTTPS origins. Keep the existing
`/api/:path*` and `/:path*` suffixes. Vercel reads this file from Git, so
commit those public URL changes yourself. Vercel does not expand environment
variables in these JSON destinations. Set the following build variables in
Vercel if overriding the existing defaults:

```text
VITE_COMMERCE_API_URL=/api
VITE_GENIE_AGENT_URL=/genie-api
```

The rewrites forward these paths to the two Render services. Do not place
database credentials or a Gemini key in `VITE_` variables. See
[Vercel rewrites](https://vercel.com/docs/routing/rewrites).
The application must also accept requests from the deployed frontend origin;
production CORS behavior has not been verified here. A same-origin browser
rewrite alone does not guarantee upstream origin acceptance.

## 5. Verify before the evaluation window

On 29 December, rehearse the complete journey on the actual public URLs with
an isolated test customer. Check the following again before each scheduled
evaluation on 30 and 31 December, using the evaluator's time zone.

1. Check Render's remaining monthly instance hours, outbound bandwidth and
   pipeline minutes, Neon compute, storage and transfer, Vercel usage and Gemini
   free-project quota. Check the remaining December allowance after other
   workspace usage. Avoid unnecessary builds during the evaluation.
2. Open the public frontend and browse a restaurant and menu. Confirm Commerce
   health and database-backed search. A health response alone does not verify
   database writes or the agent workflow.
3. In Genie, request a compatible dish, review the tool trace and cart, preview,
   explicitly confirm in the test environment, and track the resulting order.
   Verify the public `/mcp` endpoint with an MCP client as well. Do not retry
   placement automatically if the result is uncertain.
4. Check the first request after a period of inactivity. Record how long the
   full journey takes and whether the chat times out. If a service is asleep,
   open Commerce health first, then the MCP client and Genie. Manual warm-up
   helps a scheduled demo but cannot keep an unscheduled visit warm.

No live public journey was tested for this guide. If a mandatory step fails,
the deployment is not ready for an unsupervised evaluation.

Replace the placeholders with actual public URLs:

```powershell
$Commerce = "https://YOUR-COMMERCE-HOST"
$Web = "https://YOUR-VERCEL-HOST"
curl.exe -fsS "$Commerce/api/health"
curl.exe -fsS "$Web/"
curl.exe -fsS "$Web/api/restaurants/search"
```

Allow the first request to wake each service. A timeout or 502 during startup
can be temporary; inspect Render startup logs and retry read-only requests.
The frontend chat request has a 65-second timeout, so a chain of cold starts
can exceed it. Agent conversation state is held in process memory and is lost
on restart or sleep. Check the current cart and start a new chat if necessary.

In a separate test account, use the UI to check registration, login, profile,
restaurant search, menu, cart, preview, explicit confirmation, tracking and
cancellation eligibility. Verify MCP tools using an MCP client and a test
identity. Check chat uses the same commerce data. Avoid real customer orders.
These end-to-end flows require a deployed environment and have not been
verified by preparing this guide.

## Common problems

- **502 or timeout** — check service startup and cold-start state, then confirm
  the configured public service origins match the Render dashboard.
- **Database startup failure** — check the Neon project status, JDBC URL,
  database name, TLS parameter and migration logs. Preserve existing data.
- **Frontend shows an HTML page for an API request** — replace the placeholder
  rewrite destinations and redeploy the Vercel project.
- **Browser reports an origin error** — the deployed origin and existing
  backend configuration need a separately reviewed integration change.
- **Quota exhausted** — inspect the provider's usage dashboard and wait for
  its reset. Do not select a paid plan to continue a $0 deployment.
- **Chat model unavailable** — check the model and free-tier availability in
  AI Studio. Update `GEMINI_MODEL` to an available tool-calling model.

## Cost checklist

Keep every Render service on Free, the Neon organization on Free, and Vercel
on Hobby. Do not purchase domains or enable paid add-ons. Avoid adding a
payment method where the free service permits it. Render can bill excess
bandwidth and pipeline usage when a payment method is present. Review the
workspace's usage and spending settings before deployment. Free hosting does
not provide guaranteed continuous availability.
