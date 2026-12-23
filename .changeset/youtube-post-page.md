---
'@postrun/js': minor
'@postrun/react': minor
---

The post page: a variant's lifecycle, and editing or deleting a published YouTube video.

- Spec sync. `PostVariant` gains `supported_actions`, the `PostVariantAction`s (`edit`, `unpublish`, `comment`) that can work on its published post now. Comments on a published post are typed: `postsListComments`, `postsCreateComment`, `postsUpdateComment` and `postsDeleteComment`, with `PostComment`, `PostCommentList`, `CommentWriteResult`, `DeletedComment` and `CommentAction`. `ErrorCode` gains `comments_unavailable`, `comment_failed` and five `facebook_reel_*` video codes. The YouTube privacy status, license and caption track are named types. `PATCH /v1/posts/{id}/variants/{variant_id}` also edits a Facebook Page post's `body`. `TrackedPost` gains `body`.
- `@postrun/js`: `variantPhase(variant)` returns a `PostVariantPhase`: `waiting`, `publishing`, `processing`, `live`, `unknown` (published, but Postrun no longer holds the platform's details), `deleted`, `removed`, or `failed` with its `error` and whether the platform refused it (`onPlatform`).
- `@postrun/js`: YouTube edit helpers. `youtubeVideoDetails(variant)` reads a video's title, description and visibility into a `YouTubeVideoDetails`. `youtubeVideoEdit(saved, draft)` builds the `EditPostVariantInput` with only what changed, or `null`. `youtubeVideoProblems(draft)` returns what YouTube would refuse in the title and description, with `YOUTUBE_TITLE_MAX_LENGTH` and `YOUTUBE_DESCRIPTION_MAX_LENGTH`.
- `@postrun/js`: the YouTube Analytics note no longer says YouTube is still processing a published video. It says when watch time, engaged views and more arrive.
- `@postrun/react`: `useEditPostVariant(postId)` and `useUnpublishPostVariant(postId)` change or delete a published variant on its platform. Retrying the same change after a lost response or a server error reuses its `Idempotency-Key`, so it never runs twice. The returned post goes in the post's cache and the post lists refresh. After an error the post is read again.
- `@postrun/react`: `useConnect` and `Connect` report `reauth_required`, not `select_failed`, when your user left out a permission the platform needs. Ask them to connect again and allow every permission.
