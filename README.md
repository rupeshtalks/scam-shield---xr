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

The managed Manus workspace supplies `DATABASE_URL`, session/auth environment variables, and the built-in API values. For a standalone local setup, copy `.env.example` to `.env` and provide a compatible database connection.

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
