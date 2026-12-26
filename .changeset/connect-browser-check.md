---
'@postrun/js': minor
'@postrun/react': minor
---

The first redeem of a connect link needs a credential or a browser check.

- Spec sync. `connectionsRedeem` (`POST /v1/connect/redeem`) now sends the client's token. The first redeem of a link needs a secret key, or a token that covers the profile of the link and grants `connections:write`, or the `browser_check_token` that Postrun's hosted connect page gets. Without one it answers 403 `connect_browser_unverified`. Later redeems with the same `claim` need neither.
- `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` need no change. They create the link with the same token that now redeems it.
