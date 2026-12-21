---
'@postrun/react': patch
---

`useConnect` and `<Connect>` no longer report a connect as cancelled while the user is still signing in. Google, X, LinkedIn, Facebook and Instagram sign-in pages cut the page's link to the popup, so the popup looked closed while it was still open, and a connect that then succeeded was reported as `cancelled`. The flow now waits for the platform's answer. Give users a Cancel button while `state.phase` is `connecting` and wire it to `reset()`: it ends the attempt, returns to `idle` and fires no callback. The platform's popup may stay open, so the user closes it themselves.
