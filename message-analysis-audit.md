# Message-analysis audit

The message path is: `Dashboard` or `Scanner` state → normalized `safeMessage`/`safeContent` → `analysis.message({ content })` through tRPC → `contentInput` preprocessing → `analyzeContent(input.content, "message")` → optional Gemini enrichment → persistence → typed mutation result → `ResultPanel`.

The historical exception was in the detector’s rule-matching loop: the `user(name)?` regex contains an optional capture group, so `String.match()` returned an array containing `undefined`; the loop then called `.trim()` on every match entry. The corrected loop filters match values by `typeof value === "string"` before trimming. The surrounding boundaries also remain defensive: the frontend initializes and normalizes state to a string, the router preprocesses missing, `null`, and `undefined` values to an empty string before applying the minimum-length schema rule, and the detector rejects non-string top-level content before calling `.trim()`.

The request field is consistently named `content` in the frontend mutation calls, tRPC schemas, router procedures, detector, persistence helper, and returned result. The client now also validates the returned result shape before rendering nested `signals` and `suspiciousEntities`; incomplete responses produce `The analysis response was incomplete. Please try again.` instead of a render-time exception.

Validation behavior is explicit: empty, whitespace-only, missing, `null`, and `undefined` inputs return a controlled minimum-length validation error; inputs over 10,000 characters return `Content is too long.`; valid scam and non-scam messages complete through analysis and persistence.
