# ScamShield XR: Vercel deployment configuration

## Executive conclusion

The current repository is a **full-stack Express + tRPC application**, not a frontend-only Vite site. Its working production command is `pnpm build`, followed by `NODE_ENV=production node dist/index.js`; the server mounts `/api/trpc`, `/api/oauth/callback`, storage proxy routes, and the built frontend in one process. The repository does not currently contain a `vercel.json` file or a Vercel Function entrypoint in one of Vercel’s recognized locations.

Therefore, do not deploy this repository to Vercel as a static Vite project and expect authentication, database-backed history, or message analysis to work. Vercel’s Express integration can run an Express application as a Function, but the application must be exposed through a recognized Express entrypoint, and Vercel does not serve assets through `express.static()` in that mode [1]. The existing project works as-is on Manus WebDev. A Vercel deployment requires a small serverless adapter/refactor; that would not be an unchanged deployment.

## Recommended path for the existing code

For the application exactly as currently implemented, use the Manus **Publish** action. It preserves the managed Express server, database integration, Manus OAuth, server-side secrets, and same-origin `/api/trpc` and `/api/oauth/*` routes. The current verified preview is:

> https://3000-ivv8rb9ouigekp5a5o194-8e972e81.sg1.manus.computer

If Vercel is mandatory, use the adapter path below before deploying.

## Vercel project settings

| Vercel setting | Exact value for this repository | Reason |
|---|---|---|
| Repository | `rupeshtalks/scam-shield---xr` | GitHub source repository |
| Production branch | `main` | Matches the repository’s current branch |
| Root directory | `.` | `package.json`, `vite.config.ts`, `client/`, and `server/` are at repository root |
| Framework preset | `Other` for the adapted full-stack deployment | The current project is not a Vercel-native Next.js/React framework project |
| Install command | `pnpm install --frozen-lockfile` | Uses the committed `pnpm-lock.yaml`; enable Corepack or select a pnpm-capable Node build image |
| Build command | `pnpm build` | Runs Vite and bundles the server entrypoint |
| Output directory | `dist/public` only for the static frontend portion | This is the Vite output, but it does not by itself deploy the Express API |
| Node.js version | A currently supported Node.js LTS version compatible with the lockfile and `tsx`/`esbuild` | Select the same major version used in CI/local verification; do not use an end-of-life version [2] |
| Development command | Leave unset unless using `vercel dev`; otherwise use the project’s `pnpm dev` locally | Vercel’s development command is not the production server command |
| Functions | Configure only after adding a recognized `api/` Express entrypoint | The current `server/_core/index.ts` starts a listener but is not in a recognized Vercel Function location |
| Region | Use the default unless the database provider requires a nearby region | Keep Function-to-database latency low |
| Deployments | Production from `main`; Preview for other branches | Vercel applies environment variables by deployment environment [3] |

Vercel’s current Express guidance supports an Express entrypoint that exports the app or listens on a port from recognized locations such as `app.ts`, `index.ts`, `server.ts`, or `src/index.ts`; this repository’s current entrypoint is `server/_core/index.ts`, so it needs an adapter or refactor [1].

## Required Vercel environment variables

Create these in **Vercel Project Settings → Environment Variables**. Add them to **Production** and, where preview testing is needed, separately to **Preview**. Use encrypted Vercel environment storage; do not add them to Git, `README.md`, `vercel.json`, browser code, or shell history. Vercel applies variable changes only to new deployments [3].

| Variable | Required scope | What the value must be | Where it comes from |
|---|---|---|---|
| `DATABASE_URL` | Server runtime: Production and Preview | A MySQL/TiDB-compatible connection string, including SSL parameters required by the provider | The project’s managed database connection details or the chosen external MySQL/TiDB provider |
| `JWT_SECRET` | Server runtime: Production and Preview | A high-entropy random signing secret; use a newly generated value for production and never reuse a public/test value | Generate it in a password manager or secure secret generator; store only in Vercel |
| `VITE_APP_ID` | Build and server runtime: Production and Preview | The OAuth application ID for ScamShield XR | The Manus OAuth application/project configuration; this is a public identifier but must match the registered app |
| `OAUTH_SERVER_URL` | Server runtime: Production and Preview | The official Manus OAuth/API base URL used for code exchange and user information | The Manus project’s OAuth configuration; copy the exact value supplied by the platform, not a guessed URL |
| `VITE_OAUTH_PORTAL_URL` | Client build: Production and Preview | The official browser login portal URL | The Manus OAuth portal configuration |
| `OWNER_OPEN_ID` | Server runtime: Production and Preview | The owner identity used by the Manus scaffold | The Manus project owner context |
| `OWNER_NAME` | Server runtime: Production and Preview | The owner display name used by the scaffold | The Manus project owner context |
| `BUILT_IN_FORGE_API_URL` | Server runtime when storage/AI platform services are used | The Manus built-in Forge API base URL | The Manus project’s automatically supplied backend integration settings |
| `BUILT_IN_FORGE_API_KEY` | Server runtime when Forge-backed services are used | The backend-only Forge credential | The Manus project’s secret manager/connector; never expose it as a `VITE_` variable |

`PORT` must **not** be hardcoded or committed. Vercel supplies the runtime port to a Function. `NODE_ENV` should be `production` for production execution; Vercel normally supplies the deployment environment, but it may be set explicitly if the selected runtime requires it.

## Optional variables

| Variable | When to configure it | Source and handling |
|---|---|---|
| `GEMINI_AI_ENABLED` | Set to `true` only when optional AI enrichment is desired; otherwise omit or set `false` | Application configuration decision; the deterministic local rule engine remains the fallback |
| `GEMINI_MODEL` | Optional model override | Use a valid Gemini model ID; the application defaults to `gemini-3-flash-preview` |
| `GEMINI_TIMEOUT_MS` | Optional timeout override | Milliseconds; the application defaults to `3500` and bounds the value |
| `VITE_ANALYTICS_ENDPOINT` | Only if analytics are enabled | The analytics service endpoint from the Manus project configuration |
| `VITE_ANALYTICS_WEBSITE_ID` | Only if analytics are enabled | The analytics site identifier from the Manus project configuration |
| `VITE_APP_TITLE` | Optional branding override | The desired public application title, configured through project settings |
| `VITE_APP_LOGO` | Optional branding override | A managed logo URL or project setting, not a local secret-bearing file |
| `VITE_FRONTEND_FORGE_API_URL` | Only if the currently unused map component is enabled | The browser-safe Forge maps endpoint |
| `VITE_FRONTEND_FORGE_API_KEY` | Only if that map component is enabled | A browser-scoped/public frontend key supplied for that service; never substitute `BUILT_IN_FORGE_API_KEY` |

Do not create `GEMINI_API_KEY` for the current adapter unless the application code is changed to use it. The repository’s Gemini integration uses the server-side built-in Forge variables instead.

## OAuth production requirements

After Vercel assigns the production domain, register this exact callback URL in the Manus OAuth application:

```text
https://YOUR-VERCEL-DOMAIN.vercel.app/api/oauth/callback
```

Use the same HTTPS origin in the OAuth app’s allowed redirect URI list. The frontend constructs the callback from `window.location.origin`; do not set a localhost callback in production. The callback handler verifies a nonce cookie, exchanges the authorization code through `OAUTH_SERVER_URL`, creates the signed session cookie, and redirects to the dashboard. The production domain must therefore use HTTPS and preserve cookies through the Vercel proxy. The code already recognizes `x-forwarded-proto: https` when deciding whether to set the `Secure` attribute.

Preview deployments need either their own registered OAuth redirect URLs or a stable production-domain test. Do not assume the production callback registration will accept arbitrary preview domains.

## Required Vercel adapter work for a complete deployment

Vercel compatibility is implemented without changing local development. The exact adapter files are `server/_core/app.ts` (reusable Express app factory), `server/_core/index.ts` (existing local Vite/static server and listener), root `index.ts` (recognized Vercel Express entrypoint), `scripts/prepare-vercel.mjs` (copies Vite output into root `public/**`), `vercel.json` (install/build/output settings and SPA fallback), `.gitignore` (ignores generated `public/**`), and `server/_core/app.test.ts` (route-registration regression). The SPA rewrite excludes `/api/*`, so `/dashboard`, `/history`, and `/scanner` resolve to `index.html` while `/api/trpc`, `/api/oauth/callback`, and storage proxy routes remain on the Express app.

Do not solve this by pointing the frontend at the Manus preview URL or by hardcoding a localhost API URL. The browser must call same-origin `/api/trpc`, and the Vercel Function must own the backend routes. Do not copy Manus-managed secrets into the browser bundle.

## Post-deployment verification

After a Vercel deployment, verify the root page returns HTTP 200, the JavaScript and CSS assets load from the Vercel domain, `/api/trpc` is reachable on the same origin, and `/api/oauth/callback` is registered with the exact production origin. Then complete login, dashboard redirect, page refresh, message analysis with the scam preset, safe-message analysis, empty-message validation, history persistence, logout, and login-again. Confirm that no browser request targets `localhost` or the Manus preview domain, and inspect Vercel Function logs for runtime exceptions. The undefined `.trim()` regression must remain covered by the existing test suite before each production deployment.

## References

[1]: https://vercel.com/docs/frameworks/backend/express "Express on Vercel"
[2]: https://vercel.com/docs/functions/runtimes/node-js/node-js-versions "Vercel supported Node.js versions"
[3]: https://vercel.com/docs/environment-variables "Vercel environment variables"
[4]: https://vercel.com/docs/project-configuration "Vercel project configuration"
