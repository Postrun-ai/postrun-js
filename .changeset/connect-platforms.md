---
'@postrun/js': minor
'@postrun/react': minor
---

One connect link can cover several networks.

- Breaking, spec sync. `connectionsConnect` (`POST /v1/profiles/{id}/connect`) takes `platforms`, a list of 1 to 6 networks, in place of `platform`. Change `body: { platform: 'x' }` to `body: { platforms: ['x'] }`. A body that still sends `platform` gets 422 `validation_failed`.
- Breaking, spec sync. `connectionsRedeem` (`POST /v1/connect/redeem`) requires `platform`, the network to sign in to, which must be one the link lists. It takes an optional `connection_id` to reconnect that connection from the same link.
- Spec sync. `connectionsConnect` and `connectionsReconnect` take `allow_disconnect` (default `false`), which lets your user disconnect accounts on the hosted page. Setting it to `true` from a token needs `connections:delete`.
- Spec sync. Webhook endpoints can subscribe to `connection.deleted`. TikTok and YouTube analytics gain audience breakdowns (ages, genders, countries) and a view retention curve.
- `@postrun/js`: `parseConnectMessage(event.data)` and `parseConnectReturnUrl(url)` read what the hosted connect page reports, one `HostedConnectResult` per network, from its popup message or from the `results` parameter it adds to `return_url`. A result's `status` is `connected_active`, `connected_pending`, `cancelled`, `not_connected`, `disconnected` or `error`.
- `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` still connect one network, with no change for callers. `useConnect` sends `platforms: [platform]`. `useReconnect` reads the connection to learn its platform for the redeem, so its token needs `connections:read` as well as `connections:write`.
