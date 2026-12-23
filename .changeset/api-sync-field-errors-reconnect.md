---
'@postrun/js': minor
'@postrun/react': minor
---

API sync: readiness problems are field errors, `schedule_at` on validate, and reconnect.

- Spec sync. A `POST /v1/posts/validate` issue is now the shared `FieldError` (`{ field, code, detail, display_error, hint?, allowed?, got? }`), the same shape as a 422's `errors[]` item. `variant_index`, `path`, `message` and `platform` are gone: read the variant from `field`, such as `variants.0.settings.title`, or `schedule_at` for the post. Validate takes `schedule_at`, required when `publish` is `schedule` and refused when it is `now`. Instagram and Facebook take `cover_media_id` instead of `cover_url`. X polls lose `reply_settings` and replies lose `auto_populate_reply_metadata`. `content_kind` and Instagram `media_type` are gone; `PostType` gains `document`, `article` and `poll`. Resources carry an `object` literal and non-null timestamps. Request logs use `post_id` and `outcome.variants`. `POST /v1/connections/{id}/reconnect` is typed as `connectionsReconnect`, and `GET /v1/posts` takes `approval_status`, `platform`, `connection_id`, `tag`, `sort` and `order`.
- `@postrun/js`: `parseFieldPath(field)` splits a field error's `field` into `{ variantIndex, path }`: `variants.0.settings.title` gives `{ variantIndex: 0, path: ['settings', 'title'] }`, `schedule_at` gives `{ variantIndex: null, path: ['schedule_at'] }`.
- `@postrun/js`: `ValidationIssue` and `PostrunFieldError` are the generated `FieldError`, so `display_error` is always a string and `code` is the closed `ErrorCode` union. A field error with a code this SDK version does not know is left out of `fieldErrors`.
- `@postrun/react`: `useValidatePost().validate` takes `schedule_at` and sends it.
- `@postrun/react`: `useCalendar` filters by `approval_status`, `platform`, `connection_id` and `tag`, and sorts with `sort` and `order`.
- `@postrun/react`: `useReconnect({ profileId, connectionId })` authorizes a connection again in-app, keeping its id and its scheduled variants. It returns the same `{ state, start, prepare, select, reset }` as `useConnect`. When your user authorizes a different platform account, it ends in `error` with the new `ConnectErrorReason` `account_not_available`.
- `@postrun/react`: `TikTokPublishPanel` keeps Post disabled while validate reports a problem on the TikTok variant. Before, it read the removed `variant_index` and treated every variant as accepted.
