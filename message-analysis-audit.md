# Message-analysis audit

The message path is: `Dashboard` or `Scanner` state → normalized `safeMessage`/`safeContent` → `analysis.message({ content })` through tRPC → `contentInput` preprocessing → `analyzeContent(input.content, "message")` → optional Gemini enrichment → persistence → typed mutation result → `ResultPanel`.

The historical exception occurred when the detector received an undefined `content` value and evaluated `.trim()` before validating that the value was a string. The corrected boundary now validates in both places: the frontend initializes and normalizes state to a string, while the router preprocesses missing, `null`, and `undefined` values to an empty string before applying the minimum-length schema rule. The detector independently rejects non-string values before calling `.trim()`, so it cannot be reached with an invalid input even if another caller bypasses the UI.

The request field is consistently named `content` in the frontend mutation calls, tRPC schemas, router procedures, detector, persistence helper, and returned result. The client now also validates the returned result shape before rendering nested `signals` and `suspiciousEntities`; incomplete responses produce `The analysis response was incomplete. Please try again.` instead of a render-time exception.

Validation behavior is explicit: empty, whitespace-only, missing, `null`, and `undefined` inputs return a controlled minimum-length validation error; inputs over 10,000 characters return `Content is too long.`; valid scam and non-scam messages complete through analysis and persistence.
