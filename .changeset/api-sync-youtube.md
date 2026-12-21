---
'@postrun/js': minor
'@postrun/react': minor
---

Spec sync. A post variant's `warning` (one `PostVariantError` or `null`) is now `warnings`, a list that is empty when there is nothing to report. YouTube captions, first comment, playlists, categories, editing a live video and unpublishing are now typed. X posts no longer take `settings.quote_tweet_id`, so `XPostPreview` drops the quoted-post card: the `quotedTweet` prop and the `XPreviewQuotedTweet` type are removed.
