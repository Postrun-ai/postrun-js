---
'@postrun/js': minor
'@postrun/react': minor
---

One connect link can cover several networks.

- Breaking, spec sync. `connectionsConnect` (`POST /v1/profiles/{id}/connect`) takes `platforms`, a list of 1 to 6 networks, in place of `platform`. Change `body: { platform: 'x' }` to `body: { platforms: ['x'] }`. A body that still sends `platform` gets 422 `validation_failed`.
- Spec sync. `connectionsRedeem` (`POST /v1/connect/redeem`) takes `platform`, the network to sign in to, which must be one the link lists. Leave it out when the link has one network, such as a reconnect link; a link with several networks needs it. It also takes an optional `connection_id` to reconnect that connection from the same link.
- Spec sync. `connectionsConnect` and `connectionsReconnect` take `allow_disconnect` (default `false`), which lets your user disconnect accounts on the hosted page. Setting it to `true` from a token needs `connections:delete`.
- Spec sync. Webhook endpoints can subscribe to `connection.deleted`. TikTok and YouTube analytics gain audience breakdowns (ages, genders, countries) and a view retention curve. `mediaCreateUploadLink` creates a media upload link (`POST /v1/media/upload-link`), and `operationsGet` takes `include_response_schema`.
- `@postrun/js`: `parseConnectMessage(event.data)` and `parseConnectReturnUrl(url)` read what the hosted connect page reports, one `HostedConnectResult` per network, from its popup message or from the `results` parameter it adds to `return_url`. A result's `status` is `connected_active`, `connected_pending`, `cancelled`, `not_connected`, `disconnected` or `error`.
- `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` still connect one network, with no change for callers. `useConnect` sends `platforms: [platform]` and redeems for that platform. `useReconnect` redeems its one-network link without `platform`.
