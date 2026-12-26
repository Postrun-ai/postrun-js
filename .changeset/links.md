---
'@postrun/js': minor
'@postrun/react': minor
---

Connect and upload links share one `Link` shape and one set of `links` operations.

- Spec sync. `connectionsConnect`, `connectionsReconnect` and `mediaCreateUploadLink` return a `Link`: `{ id, kind, url, expires_at }` (the upload link as the media asset's `upload_link`). `url` is the hosted page; treat it as a secret. Each create takes `ttl_seconds`, `return_url`, `locale` and `branding` (`LinkBranding`, `LinkBrandingColors`). `connectionsConnect` takes `platforms`, 1 to 6 of them, and `allow_disconnect`.
- Spec sync. `linksGet` returns a link's `LinkDetails` (`state` is `open`, `expired`, `revoked` or `used`), and `linksRevoke` revokes it.
- Spec sync. A connect link runs its sign-in with your frontend token: `linksCreateConnectSession` returns the `ConnectSession`, `linksGetConnectStatus` returns the `ConnectStatus` of each platform of the link, and `linksDisconnect` deletes a connection when the link has `allow_disconnect`.
- Spec sync. `ErrorCode` has `link_expired`, `link_used`, `link_revoked` and `human_check_failed`.
- Spec sync. Post and account analytics carry audience breakdowns: TikTok `impression_sources`, `audience_countries`, `audience_types` and `video_view_retention`; YouTube videos `audience_ages`, `audience_genders`, `views_by_country` and `video_view_retention`; YouTube channels `audience_ages`, `audience_genders` and `views_by_country`; TikTok accounts `audience_ages`, `audience_genders`, `audience_countries` and `audience_cities`.
- `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` create the link and start its sign-in session with `linksCreateConnectSession` when they prepare. `ConnectErrorReason` has `link_expired`, `link_used`, `link_revoked` and `link_invalid` for a link the API refuses.
