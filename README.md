# ScamShield XR

ScamShield XR is a full-stack cybersecurity hackathon prototype that gives people a second opinion before they click, scan, pay, or share sensitive information. It analyzes user-submitted messages, URLs, and QR-derived text, explains the matched scam signals, and saves completed assessments to authenticated history.

## Product promise

ScamShield XR is intentionally an explainable assistant, not a production threat-intelligence service. It does not access a real SMS inbox, open submitted URLs, perform payments, initiate transactions, or store passwords, OTPs, PINs, CVVs, or banking credentials.

## Stack and architecture

The app uses React 19, Vite, Tailwind CSS 4, TypeScript, Express, tRPC, Drizzle ORM, and the Manus-managed MySQL-compatible database. The frontend calls typed protected procedures under `/api/trpc`; server procedures validate input, run the local weighted detector, save safe analysis metadata, and return structured results. The detection engine is modular and can be enriched with an optional server-side AI provider later without making AI a requirement.

## Features

The public landing page introduces the product and its practical contextual-XR visual language. Authenticated users get a responsive dashboard with database-backed statistics, live safe/scam test controls, message scanning, URL pattern analysis, a QR camera and image-upload decoder, searchable history, risk filtering, and settings that accurately describe the prototype's protection boundaries.

Every result includes a score from 0 to 100, a text risk level, category, confidence, analysis method, matched signals, severity and weight for each signal, detected entities, an explanation, and a recommended next step. Scores are weighted rather than driven by one keyword: urgency, credential requests, OTP requests, payment requests, impersonation, threats, prize/delivery/job lures, APKs, shortened links, unsafe protocols, and IP-based destinations are evaluated together.

## Installation and commands

```bash
pnpm install
pnpm drizzle-kit generate
pnpm dev
```

Useful verification commands:

```bash
pnpm check
pnpm test
pnpm build
```

The managed Manus workspace supplies `DATABASE_URL`, session/auth environment variables, and the built-in API values. For a standalone local setup, define the required variables in your local environment and provide a compatible database connection; never commit the resulting `.env` file.

## Live demo and deployment

The latest runnable preview is available at [ScamShield XR on Manus](https://3000-ivv8rb9ouigekp5a5o194-8e972e81.sg1.manus.computer). The repository includes a Vercel-compatible Express entrypoint (`index.ts`), reusable backend factory (`server/_core/app.ts`), build asset preparation (`scripts/prepare-vercel.mjs`), and `vercel.json`. No Vercel URL is claimed here because deployment was not requested during this implementation pass. After connecting the repository in Vercel and configuring the encrypted variables below, replace this paragraph’s status with the assigned `https://*.vercel.app` URL.

## Production deployment settings

For a managed production deployment, set `NODE_ENV=production`, use the project’s Node/pnpm build commands (`pnpm install --frozen-lockfile`, `pnpm build`), and run the generated server entrypoint with the platform-provided `PORT`. The application expects same-origin `/api/trpc` and `/api/oauth/*` routes; do not hardcode localhost URLs or split the frontend from the backend without configuring a compatible API proxy.

Required server-side variables are `DATABASE_URL`, `JWT_SECRET`, `VITE_APP_ID`, `OAUTH_SERVER_URL`, and `VITE_OAUTH_PORTAL_URL`. The Manus backend also supplies `BUILT_IN_FORGE_API_URL` and `BUILT_IN_FORGE_API_KEY`; keep both server-only. `OWNER_OPEN_ID` and `OWNER_NAME` support the scaffold owner context. Gemini enrichment is optional and uses `GEMINI_AI_ENABLED`, `GEMINI_MODEL`, and `GEMINI_TIMEOUT_MS`; the local rule engine remains the fallback. Never commit values for any of these variables, and configure them through the hosting provider’s encrypted environment settings.

## Environment variables

`GEMINI_API_KEY` is optional and must never be committed. The default application intentionally works without it by using the local rule engine. `DATABASE_URL` is the managed database connection used by Drizzle. `JWT_SECRET`, `VITE_APP_ID`, `OAUTH_SERVER_URL`, and `VITE_OAUTH_PORTAL_URL` are supplied by the Manus project scaffold for authenticated sessions.

## Authentication

The project uses the scaffolded Manus OAuth session flow. The dashboard and scan/history procedures are protected and scoped to the signed-in user's database identity. The landing page's Log in and Get started actions launch the real authentication flow; preview environments can use the platform's authenticated session state.

## QR and URL safety

The QR scanner requests camera permission only after the user clicks Open camera and also supports local image decoding with `jsqr`. QR output is presented for review before analysis. URL analysis uses local patterns only; it never navigates to, fetches, or claims live intelligence about a submitted destination.

## Database

The `analysis_history` table stores user ownership, input type, a bounded preview and submitted content, score, level, category, confidence, serialized signals/entities, explanation, recommended action, method, and UTC timestamp. No sensitive authentication or payment secrets are stored in analysis history.

## Demo flow

Open the landing page, choose Get started, authenticate, and open the dashboard. Choose Send scam test to run the provided KYC message through the real detector, observe the loading state and transparent signal list, then open Detection history to confirm persistence. Send safe test to compare a low-risk notification. The Message scanner, URL analyzer, and QR scanner use the same backend procedures.

## Limitations

This is a demonstration/prototype and does not replace a security team, browser reputation service, malware sandbox, or live threat-intelligence feed. Rule-based analysis can miss novel scams and can produce false positives. Camera scanning depends on browser permissions and device support. AI enrichment is intentionally optional and the local engine remains the reliable baseline.

## Gemini AI enrichment audit

Gemini enrichment is implemented only in server-side code through the preconfigured `BUILT_IN_FORGE_API_URL` and `BUILT_IN_FORGE_API_KEY` variables. Neither credential is imported by client code or returned by any API. The feature is opt-in with `GEMINI_AI_ENABLED=true`; `GEMINI_MODEL` accepts only Gemini model IDs and defaults to the live-verified `gemini-3-flash-preview`, while `GEMINI_TIMEOUT_MS` defaults to 3500 ms and is bounded to 250–10000 ms by the adapter.

The rule engine remains authoritative for `riskScore`, `riskLevel`, matched signals, entities, and all safety decisions. Gemini can only enrich the category, explanation, and recommended action after a strict JSON-schema response is validated. Missing credentials, disabled configuration, malformed JSON, schema mismatch, provider errors, request timeouts, and aborted upstream calls all return the original `RULE_ENGINE` result without blocking the scan. Gemini calls use the built-in server helper with `maxTokens` and an abortable timeout; no raw API key is exposed to the browser.

The Gemini audit is covered by `server/gemini.test.ts`, including valid enrichment, malformed responses, schema mismatch, provider failure, timeout fallback, and disabled behavior. A live server-side check confirmed that the enabled Gemini path can return `AI_PLUS_RULES`, while the fallback path remains safe when the provider is unavailable.
