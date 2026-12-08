---
'@postrun/js': major
'@postrun/react': major
---

**Ads connections are gone, and two connect fields have new names.** Update your code if it reads any of these.

Removed:

- `Connection.kind` and the `ConnectionKind` type. Every connection is a social posting account now, so there is nothing to tell apart.
- `ConnectionsFilter.kind` in `@postrun/react`. Filter connections by `status` instead.
- `Connection.currency` and `DiscoverableAccount.currency`.
- The `meta_ads`, `google_ads` and `tiktok_ads` values of `platform`. They could no longer be connected.

Renamed:

- `nango_host` is now `connect_host` on the connect-session response from `POST /v1/profiles/{id}/connect`.
- The `nango_connection_id` filter on `GET /v1/profiles/{id}/connections` is now `grant_id`.

If you use `useConnect()` or `<Connect>` from `@postrun/react`, upgrade to 5.0.0 and there is nothing else to change: they read the new names for you. Earlier versions can no longer complete an embedded connect.
