# Authentication flow audit evidence

At 2026-08-23 00:36 UTC, the managed preview `/dashboard` was opened in the sandbox browser. The route rendered the protected sign-in gate with `Sign in to continue`, explanatory text, and a visible `Sign in` button. The browser session shown was `Browser: Sandbox`, not the user’s signed-in personal browser session, so a real OAuth credential exchange could not be completed in this browser context. The application-side protected-route gate is functioning and no page-level runtime error was observed on this load.

The visible Sign in control was activated from the protected route. It navigated to the Manus authentication domain, confirming the control is wired to the real OAuth flow. The provider displayed its scheduled maintenance page (`manus.im/maintenance`) instead of a login form, so completing credentialed login, refresh persistence, and logout could not be exercised in this environment during the audit window.

Runtime log review found repeated successful `GET /api/trpc/auth.me` responses with HTTP 200 during the previously authenticated harness run, including refreshed `lastSignedIn` timestamps. The latest console/network error scan did not identify a matching client exception or failed application API request. Session tokens and personal identity values were intentionally excluded from this note.
