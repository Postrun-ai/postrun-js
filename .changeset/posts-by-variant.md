---
'@postrun/js': major
'@postrun/react': major
---

The new posts API, and more of the SDK generated from it.

- A post has no `status`. Each variant has one of ten: `draft`, `scheduled`, `held`, `waiting_for_media`, `approval_required`, `approval_rejected`, `publishing`, `published`, `failed` or `unconfirmed`. Lists filter on `variant_status`.
- `postsUpdate` changes the post and any of its variants. Send a failed one again with `variants: [{ id, publish: 'now' }]`, and an `unconfirmed` one with `confirm_not_live: true` too. `postsRetry` is removed.
- `publish_strategy: 'wait_for_approvals'` holds the other variants until the YouTube channel owner approves the video.
- Live posts and comments are `variants*` and need only the variant's ID: `variantsEdit`, `variantsUnpublish`, `variantsDelete`, `variantsListComments`, `variantsCreateComment` and the rest. The comment hooks take that ID too: `useComments(variantId)`.
- `postsValidateOptions` is a query, so a verdict belongs to exactly the body it checked. `TikTokPublishPanel` takes that query as `validation`.
- `usePostrunMutation` keeps the `Idempotency-Key` when the same write is sent again without a final answer, also after a dialog closed and opened, fails at once when offline, never sends a write again by itself (a `retry` in your `queryClient`'s mutation defaults does not count), refetches the reads the write can change, and types `error` as `Error`. Every write hook that only did this is removed: use the generated `*Mutation`. `useProfilesInfinite` and `useMediaInfinite` are `useInfiniteList` with the generated `*InfiniteOptions`.
- `usePost`, `useCalendar` and `usePostsInfinite` check every 5 seconds while a variant goes out, once a minute while one waits for approval, is `held` or is `unconfirmed`, and otherwise when the next post is due. They, and `useMedia`, stop once the API refuses the read with a 4xx other than 429.
- `@tanstack/react-query` (5.80 or later) is a peer dependency of `@postrun/react`, so install it in your app. Your own `queryClient` then shares one copy with ours. `@postrun/js/query` needs 5.80 too.
- Stale reads refetch when the user comes back to the tab or back online.
- `buildCreatePost`, `buildUpdatePost`, `ComposeError`, `POST_PLATFORMS`, `isPostPlatform`, `useCreatePost`, `useValidatePost`, `variantPhase`, `isPublished` and `failedVariants` are removed. The request body and `variant.status` say it directly.
- `XPostVariant`, `LinkedInPostVariant`, `InstagramPostVariant`, `TikTokPostVariant` and `YouTubePostVariant` are now the variant you read. The one you send is `XPostVariantInput` and so on. `FacebookPagePostVariant` and `FacebookPagePostVariantInput` are new.
- `UpdatePostBody`, `PostVariantChange`, `PublishStrategy`, `CreatedMedia` and `Problem` (the body of every error response) are new types. `PostList` and `PostValidation` stay, now generated. Each has its Zod schema in `@postrun/js/schemas`, such as `zUpdatePostBody`.
- `error.problem` also has `source` and `post_ids`.
- `@postrun/react` no longer re-exports API types such as `PostVariant`. Import them from `@postrun/js`. `ReadPostVariant<'x'>` is `XPostVariant` there.
- Type aliases of generated types are removed. `CreatePostInput` is `CreatePostBody`, `UpdatePostInput` is `UpdatePostBody`, `MediaResource` is `Media`, `CreateMediaResult` is `CreatedMedia`, `ValidationIssue` and `PostrunFieldError` are `FieldError`, `PostrunErrorCode` is `ErrorCode`, and `SettingsFor<'x'>` is `XPostSettings`. For the rest use the operation's type: `ListPostsQuery` is `PostsListData['query']`, `CreateProfileInput` is `ProfilesCreateData['body']`, `MediaList` is `MediaListResponse`.
- `isOwnComment` knows YouTube.
