---
'@postrun/js': minor
'@postrun/react': minor
---

Sync the SDK to the current API spec, and give apps the error detail the API already sends.

- **Spec sync.** `ErrorCode` gains `connection_required`, `media_gif_too_many_frames`, `media_resolution_too_high`, `invalid_connection_platform` and `duplicate_connection`, and drops `connection_removed`, `media_resolution_too_low` and the approval-chain codes. Approvals are one status per post now: `profilesSetApprovalSteps` is replaced by `profilesSetRequiresApproval`, and `zTokensMintBodyChecked` is removed (tokens no longer carry `sub`). Post variants lose `schedule_at` and gain `warning` and `platform_status`. X takes up to 20 images.
- **Facebook video.** Facebook settings take `video_format`: `reel` posts a Reel (3 to 90 s), `video` posts an ordinary Page video (up to 20 min, any shape). Scheduling or publishing a post with a video requires it; a draft saves without it. The codes `facebook_reel_processing` and `facebook_reel_failed` are renamed `facebook_video_processing` and `facebook_video_failed`.
- **`<FacebookPostPreview>` follows `video_format`.** A video shows as a Reel only when `video_format` is `reel`, whatever its shape, and as a feed video otherwise. Before, a vertical video always showed as a Reel.
- **LinkedIn drafts without `visibility`.** A draft may omit LinkedIn's `settings` and `visibility`; scheduling or publishing still requires `visibility`.
- **`media_upload_abandoned`.** A new `ErrorCode`: a direct upload not completed within 24 hours fails with it, and the file must be uploaded again as a new media asset.
- **`PostrunError.displayError`.** The API's end-user line (`display_error`), ready to show as-is. Each `fieldErrors` item carries its own `display_error`.
- **`PostrunNetworkError`.** A request that never reached Postrun (offline, DNS, dropped connection) throws `PostrunNetworkError` instead of a status-0 `PostrunError`, with the original error as `cause`. Uploads throw it too, both for the signing calls and for part uploads that got no response. Other upload failures still throw `UploadError`, whose `cause` is now the original error rather than its message.
- **`useMediaUpload` `onCreated`.** Pass `onCreated(media)` to `add(file, options)` to get each file's media record as soon as it exists, before its bytes finish uploading.
- `pnpm --filter @postrun/js spec:check <path-to-api-openapi.json>` fails when the SDK's spec differs from the API's.
