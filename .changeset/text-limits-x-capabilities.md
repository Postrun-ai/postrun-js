---
'@postrun/js': major
'@postrun/react': major
---

**`postsValidate` now tells a composer how much of each platform limit a post uses, so the SDK holds no limits and counts nothing.**

Breaking:

- `Connection.capabilities` is a union you narrow on `platform`: `XCapabilities` (`platform: 'x'`, `long_posts`, `max_text_length`) or `YouTubeCapabilities` (`platform: 'youtube'`, `long_uploads`, `max_video_duration_ms`, `custom_thumbnails`), or `null`. Code that reads `capabilities.long_uploads` must check `capabilities?.platform === 'youtube'` first.
- `useValidatePost`'s `validate` takes `{ content, channels, publish? }`. The validate endpoint refuses every other create field, so passing one could only fail.
- `TIKTOK_CAPTION_MAX` and `captionMaxFor` are removed from `@postrun/js` and `@postrun/react`. Read the caption's cap from validate's `usage.body.max`.
- `<TikTokCaptionField>` takes `usage` (the caption's `{ used, max }` counter from validate) instead of `postType`, and shows no count until it has one.
- `<TikTokPublishPanel>` takes `validation` instead of `variant`: a `CheckedValidation` (`{ verdict, current }`) from `useValidatePost`'s `validationFor(input)`, or `null` before the first verdict. It finds its TikTok entry by `platform`. The server decides: Post is enabled only once a verdict on the content as it is now reports no issue for the TikTok variant, so a post the API would refuse (no media, two videos, a caption over its cap) can't be posted. While a verdict is older than the last edit, Post stays disabled and the caption counter reads as re-checking.

Added:

- Each entry of `PostValidation.variants` (`PostValidationVariant`) carries `usage`: one `UsageCounter` (`{ used, max }`) per limit its platform applies, counted the way the platform counts. `XPostUsage` (`body`, X's weighted length against the account's tier; `media`), `LinkedInPostUsage` and `FacebookPagePostUsage` (`body`, `media`), `InstagramPostUsage` (`body`, `hashtags`, `mentions`, `media`), `TikTokPostUsage` (`body`, `mentions`, `media`) and `YouTubePostUsage` (`title`, `description` in UTF-8 bytes, `tags`). A counter over its `max` always has the matching entry in `issues`. Render `used / max`.
- `useValidatePost` returns `validationFor(input)`: the latest verdict as a `CheckedValidation`, `current` only while `input` is the composition it checked (compared by value). Gate a publish on a current verdict.
- `<TikTokCaptionField>` takes `stale`: the count then reads as re-checking and never flags the caption over its cap.
- `useValidatePost` and `postsValidate` take `publish: 'now' | 'schedule'` (default `now`). A `schedule` check lets an account that needs reconnecting through, since it can be reconnected before the post is due.
- A variant's `body` and an X thread continuation's `body` accept up to 100,000 characters, a YouTube `title` up to 1,000, and YouTube `tags` up to 500 tags of 500 characters each. Longer text is refused with a 422 (`invalid_field`), and the generated zod schemas check the same caps. Each cap sits well above the platform's own, so a draft just over it still saves and its `usage` counter shows by how much.
- `usage` counts hashtags in every script (`#東京`, `#café`, `#مرحبا`) and never counts an email address as a @mention, a URL fragment as a hashtag, or a digit-only tag. An X post with a GIF reports a `media` max of 1, like a video. A Standard X account that must be reconnected still reports its 280 cap.
- `connectionsListAccounts` (`GET /v1/connections/{id}/accounts`) answers 409 `connection_reauth_required` for a connection that must be reconnected, instead of a 502 `connection_discovery_failed`. Selecting an account on one (`connectionsSelect`) answers the same 409.
- Spec sync. `ErrorCode` gains `connection_needs_reauth`, `media_empty`, `media_in_use`, `media_unrecoverable`, `media_processing_failed` and `media_animation_unsupported`. An Instagram variant's `settings` is optional. A media asset's per-platform entries are named types: `MediaPlatformEntry` and `MediaFacebookPageEntry`.
