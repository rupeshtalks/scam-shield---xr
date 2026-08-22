# Message-analysis trim error investigation

## Root cause

The failing path was a string assumption crossing multiple boundaries. The detection engine previously executed `content.trim()` as its first operation in `analyzeContent`, and `analyzeUrl` similarly trimmed its argument before checking that it was a string. The React forms also called `.trim()` directly on their local content state during validation. A malformed or bypassed payload with `undefined` content could therefore throw the native `Cannot read properties of undefined (reading 'trim')` error instead of producing a user-facing validation message.

## Pre-fix evidence

The last saved checkpoint contained the unguarded detector statement `const normalized = content.trim();` at `server/detection.ts` line 68 and the unguarded URL statement `new URL(content.trim())`. The current diff adds explicit type guards immediately before those statements. The legacy statement was also independently confirmed to be the direct source of the native TypeError when its input is undefined.

## Fix

The backend now preprocesses unknown message, QR, and URL payloads into a safe string at the tRPC input boundary. Zod then applies the minimum and maximum length rules. The detection engine also remains defensive for direct callers and returns stable messages for missing, too-short, or overlong content. The dashboard and shared scanner normalize their display/validation/mutation values before any trim call.

## Regression coverage

Tests cover valid normal, scam, and arbitrary messages; empty string, whitespace-only, null, undefined, and overlong payloads; direct detector undefined input; and the successful persistence path. Invalid inputs are asserted to reject with controlled validation errors and to avoid persistence.

## Captured reproduction output

A direct harness produced the original legacy output `Cannot read properties of undefined (reading 'trim')` from the unguarded statement, while the current detector produced `Message content is required.` for the same undefined input. The browser-capable submission harness could not run because the project does not have the Playwright module installed; the managed preview was nevertheless verified to load the dashboard and message scanner UI, with empty Analyze controls disabled, and the complete message-case behavior was exercised through the typed protected-procedure tests.
