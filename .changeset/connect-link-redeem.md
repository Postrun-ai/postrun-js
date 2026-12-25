---
'@postrun/js': major
'@postrun/react': major
---

A connect link carries one code, and the sign-in session is handed over only when the link is redeemed.

- Spec sync. `POST /v1/profiles/{id}/connect` and `POST /v1/connections/{id}/reconnect` return a `ConnectLink`: `{ hosted_connect_url, connect_code, expires_at }`. They take `ttl_seconds` (60 to 604800, default 600), `locale` and `branding` (`ConnectBranding`). `hosted_connect_url` is `https://postrun.ai/connect?connect_code=…`, and `connect_code` is the only value in it. The Nango session fields and `connect_token` are gone from these responses. They no longer take an `Idempotency-Key`: a retried call makes a second link, and the unused one expires. The `connect_token` from a redeem cannot call them.
- Spec sync. `connectionsRedeem` (`POST /v1/connect/redeem`, public, no token) takes `{ connect_code, claim }` and returns a `ConnectSession`: `{ connect_session_token, connect_host, provider_config_key, session_expires_at, connect_token, profile_id, platform, connection_id, return_url }`. Redeeming again with the same claim returns the same session. Another claim gets 409 `connect_link_used`; a link past `expires_at`, or whose session ended, gets 410 `connect_link_expired`; a failed sign-in start gets 502 `connect_session_unavailable`, and the link stays open. `ErrorCode` gains those three codes.
- Spec sync. Agent tokens are typed: `tokensList`, `tokensGet` and `tokensRevoke`, with `AgentToken`, `ProfileScope` and `TokenScopes`. A request log's `source` can be `dashboard`.
- `@postrun/js`: `createConnectClaim()` makes a `claim` for `connectionsRedeem`. Make one per link and keep it.
- `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` create the link and redeem it when they prepare, so the click still opens the popup inside the user gesture. `ConnectErrorReason` gains `connect_link_expired`, `connect_link_used` and `connect_link_invalid` for a redeem the API refuses. `popup_blocked` is gone: a blocked popup ends in `cancelled`, and the next click tries again.
