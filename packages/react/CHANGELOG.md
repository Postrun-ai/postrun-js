# @postrun/react

## 7.3.0

### Minor Changes

- 488f8df: `ExpandableText`, the text fold the post previews use, is now exported, with its `ExpandableTextProps`. It shows the whole words that fit in `lines` and ends them with an inline "… more", which opens the full text:

  ```tsx
  import { ExpandableText } from "@postrun/react";

  <ExpandableText
    text={comment}
    lines={6}
    moreLabel="Read more"
    lessLabel="Show less"
  />;
  ```

  It also fixes two things in the previews that fold their caption (Instagram, TikTok, LinkedIn, Facebook and YouTube):

  - A caption that begins with an extremely long word, or has no words (only emoji or line breaks), now folds too. Before, it overflowed its lines. Captions whose first word fits are cut where they were.
  - "more" and "less" are now one button, so a keyboard user keeps their place when it switches. It goes away when an expanded caption is edited down to a text that fits.

### Patch Changes

- @postrun/js@7.3.0

## 7.2.0

### Minor Changes

- d640d9a: `dry_run` is gone from every request and response. The API refuses a request that sends it with `validation_failed`, and nothing is published, changed or deleted.

  To check a post before you send it, use `postsValidate`, or `postsValidateOptions` with TanStack Query. It takes the same body as `postsCreate`, and returns every problem in `issues` and how much of each platform limit the post uses.

  ```ts
  // Before
  await postsCreate({ client, body: { ...post, dry_run: true } });

  // After
  const { data } = await postsValidate({ client, body: post });
  ```

  `postsValidate` checks a post for publishing, so its `publish` is `now` or `schedule`, never `draft`.

  Rename these types where you import them. Without `dry_run` they were copies of types that already exist:

  - `PostWriteResult` is `Post`
  - `CommentWriteResult` is `PostComment`
  - `StoredCommentWrite` is `CommentWrite`

  The validators in `@postrun/js/schemas` change the same way: use `zPost`, `zPostComment` and `zCommentWrite`.

  `deleted` is now always `true` in the answer of `variantsDelete`, `variantsDeleteComment` and `variantsWithdrawCommentWrite`. These calls no longer take a `query`.

  A comment or a reply on a private YouTube video is refused at once with the new `ErrorCode` `youtube_video_private` (409), because YouTube does not allow comments there. `variantsUpdateCommentWrite` can return it too. When the video becomes private before the channel owner approves, the `CommentWrite` ends `failed` with that code in its `error`.

### Patch Changes

- Updated dependencies [d640d9a]
  - @postrun/js@7.2.0

## 7.1.0

### Minor Changes

- 37b727e: Every error now has the same fields. The text for developers is `detail`, as it already was on a refused request. It was `message` on the errors of posts, media, analytics, comments and request logs. The API already sends `detail`, so with 7.0.0 `message` is `undefined` there.

  ```ts
  // Before
  console.error(variant.error?.message);

  // After
  console.error(variant.error?.detail);
  ```

  Rename `message` to `detail` where you read:

  - `error` and `warnings` of a post variant, and `error` of a comment write or an approval item
  - `error` of a media asset, and `warnings` and `errors` in its `per_platform`
  - `error` of a post's analytics, and `last_error` of a tracked post
  - `error` of a request log, where `detail` is optional

  `display_error`, the sentence you can show your user, keeps its name, and the error of a request log now has it too. `PostrunError` does not change.

  New:

  - `variant.error` can have `hint`, `allowed` and `got`: what to change, the values the platform accepts, and the value it got.
  - The types `ErrorDetails`, for the fields every error shares, and `MediaError`.
  - `usePost`, `useCalendar`, `usePostsInfinite` and `useMedia` return the named types `Post`, `PostList` and `Media`, so your editor shows `PostVariantError` and `MediaError` instead of their full contents.
  - The READMEs show how to follow a post until it is published or failed. `postsCreate` with `publish: 'now'` answers while the variants are still `publishing`, so its answer never shows a failure. In React, pass the new post's ID to `usePost`. Elsewhere, read the post again with `postsGet`.

### Patch Changes

- Updated dependencies [37b727e]
  - @postrun/js@7.1.0

## 7.0.0

### Major Changes

- 064afbc: The new posts API, and more of the SDK generated from it.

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

### Patch Changes

- Updated dependencies [064afbc]
  - @postrun/js@7.0.0

## 6.10.1

### Patch Changes

- 63168e8: `uploadFile` no longer aborts the upload on the server. Before, a failed part, a failed `complete` or an aborted `signal` sent `POST /v1/media/{id}/multipart/abort`, which made the media asset `failed`, and a refused abort escaped as an unhandled rejection. Now `signal` only stops sending bytes, a failure only rejects the returned promise, and the media asset keeps its upload until you call `mediaAbort` or the upload expires.

  `useMediaUpload` keeps its behaviour for `remove` and `reset`: an item still sending bytes is aborted on the server, through `mediaAbort`. An item whose bytes fail to send is no longer aborted on the server; its media asset stays `uploading` until the upload expires.

- Updated dependencies [cf5c76d]
- Updated dependencies [63168e8]
  - @postrun/js@6.10.1

## 6.10.0

### Minor Changes

- 58cb5d9: A connect link connects up to 10 new accounts on each platform, and the approval popup is gone.

  - Spec sync. A link from `connectionsConnect` connects up to 10 new platform accounts on each of its platforms, not one. Signing in again to an account the profile already has does not count, and a `pending` connection counts only once you choose its account with `connectionsSelect`. Each `networks[]` item of the `ConnectStatus` from `linksGetConnectStatus` has `account_limit_reached`: true once the link has connected its 10 on that platform, and then `connectable` is false.
  - Spec sync. `ErrorCode` has `link_full` (409): the link already connected its 10 new accounts on the platform. `linksCreateConnectSession` returns it, and so does `connectionsSelect` when it chooses the account of a `pending` connection that the full link made. `link_used` now means only that a reconnect link already reconnected its connection, or that a sign-in or a reconnect on the link is still being saved. `linksCreateConnectSession` and `linksDisconnect` no longer return `link_expired`.
  - Spec sync. `locale` is gone from the bodies of `connectionsConnect`, `connectionsReconnect` and `mediaCreateUploadLink`. Remove it from your calls.
  - Removed with the approval popup: `opener_origin` from `CreateApprovalLinkBody` and `ApprovalLink`, and the `ApprovalLinkMessage` type with its `zApprovalLinkMessage` schema. To ask the channel owner, create the link with `approvalLinksCreate` and give the owner its `url`.
  - `@postrun/js`: `openApprovalPopup` and `ApprovalPopupResult` are removed.
  - `@postrun/react`: `useAskChannelOwner`, `AskChannelOwnerInput` and the `ApprovalPopupResult` re-export are removed. Use `useCreateApprovalLink` and give the owner the link's `url`. `ConnectErrorReason` has `link_full`, for a sign-in or an account choice that the full link refuses, and loses `link_expired`. On `link_full`, `reset()` makes a new link. A pick of an account that answers `conflict`, because another pick of the same connection is still running, ends in `connected_pending` instead of `error` `select_failed`: refetch your connections to see the result.

- 034d7ce: - `@postrun/js`: `linksDiscardPending` (`POST /v1/links/{id}/connect/discard`) deletes the pending connection a link's own sign-in created. `linksDiscardPendingMutation` is its TanStack Query builder.
  - `@postrun/react`: when a new sign-in on a network with a picker (Facebook Pages, some YouTube logins) finds no account left to connect, `useConnect` and `<Connect>` now delete the half-made connection and end in `{ phase: 'error', reason: 'nothing_to_connect' }`, so `onError('nothing_to_connect')` fires. Before, they ended in `connected_pending` and left a connection nobody could finish. Show "No new Pages, channels or accounts to connect for this login."
    - If a pick of that connection is still running, the attempt ends in `connected_pending` as before.
    - If deleting it fails, the attempt ends in `select_failed`.
    - `useReconnect` never deletes: a reconnect that finds no account still ends in `connected_pending`.
  - `@postrun/react`: `ConnectErrorReason` gains `nothing_to_connect`. A `switch` over it with no `default` needs the new case.
- 7580538: Read and write with the generated TanStack Query builders; the hooks that only wrapped one are gone.

  - `@postrun/js`: every generated query key now carries its operation's spec tag (`tags: ['Posts']`, `['Comments']`, …). `queryClient.invalidateQueries({ queryKey: [{ tags: ['Posts'] }] })` refreshes every cached post list and post.
  - `@postrun/react`: these hooks are removed. Use the generated builder with `usePostrunQuery`:

    | Removed                              | Use                                                                                                                                         |
    | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
    | `useProfiles(query)`                 | `usePostrunQuery((client) => profilesListOptions({ client, query }))`                                                                       |
    | `useProfile(id)`                     | `profilesGetOptions({ client, path: { id } })`, with `enabled: Boolean(id)`                                                                 |
    | `useConnections(profileId, filter)`  | `connectionsListByProfileOptions({ client, path: { id: profileId }, query: filter })`, with `enabled: Boolean(profileId)`                   |
    | `useConnection(id)`                  | `connectionsGetOptions({ client, path: { id } })`, with `enabled: Boolean(id)`                                                              |
    | `useDiscoverableAccounts(id)`        | `connectionsListAccountsOptions({ client, path: { id } })`, with `enabled: Boolean(id)`                                                     |
    | `usePosts(query)`                    | `postsListOptions({ client, query })`                                                                                                       |
    | `useMediaList(query)`                | `mediaListOptions({ client, query })`                                                                                                       |
    | `useCommentWrites(target, query)`    | `postsListCommentWritesOptions({ client, path: { id: postId, variant_id: variantId }, query })`                                             |
    | `useCommentWrite(target, writeId)`   | `postsGetCommentWriteOptions({ client, path: { id: postId, variant_id: variantId, write_id: writeId } })`, with `enabled: Boolean(writeId)` |
    | `useApprovalItems(query)`            | `approvalLinksListItemsOptions({ client, query })`                                                                                          |
    | `useTikTokCreatorInfo(connectionId)` | `tiktokCreatorInfoOptions({ client, path: { id: connectionId } })`, with `enabled: connectionId !== null`                                   |

  - `@postrun/react`: `postKeys`, `mediaKeys` and `commentKeys` are removed. The hooks cache under the generated keys:

    | Removed                                         | Use                                                                                                                  |
    | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
    | `postKeys.all`                                  | `[{ tags: ['Posts'] }]`                                                                                              |
    | `postKeys.lists()`                              | `postsListQueryKey({ client })` (also matches load-more lists)                                                       |
    | `postKeys.list(query)`                          | `postsListQueryKey({ client, query })`                                                                               |
    | `postKeys.infinite(filters)`                    | `postsListInfiniteQueryKey({ client, query: filters })` (whatever the page size)                                     |
    | `postKeys.detail(id)`                           | `postsGetQueryKey({ client, path: { id } })`                                                                         |
    | `mediaKeys.lists()` / `mediaKeys.detail(id)`    | `mediaListQueryKey({ client })` / `mediaGetQueryKey({ client, path: { id } })`                                       |
    | `useMediaInfinite` / `useProfilesInfinite` list | `mediaListInfiniteQueryKey({ client, query: filters })` / `profilesListInfiniteQueryKey({ client, query: filters })` |
    | `commentKeys.variant(target)`                   | `postsListCommentsInfiniteQueryKey({ client, path: { id: postId, variant_id: variantId } })`                         |

    `client` is `usePostrun().client`. A key needs it because it holds the client's base URL.

  - `@postrun/react`: `useInfiniteList` takes a generated offset-paginated `*InfiniteOptions` and an optional page size instead of `{ queryKey, fetchPage, limit }`: `useInfiniteList(logsListInfiniteOptions({ client }), { pageSize: 50 })`. The page size defaults to 20 and is not part of the cache key.
  - `@postrun/react`: the types `ConnectionsFilter` and `ApprovalItemsQuery` are removed; use the generated `ConnectionsListByProfileData['query']` and `ApprovalLinksListItemsData['query']`. `TikTokCreatorInfo` and `CommentsTarget` are still exported.

### Patch Changes

- Updated dependencies [58cb5d9]
- Updated dependencies [034d7ce]
- Updated dependencies [7580538]
  - @postrun/js@6.10.0

## 6.9.0

### Minor Changes

- 13b8590: YouTube video uploads and comment changes wait for the channel owner, who answers on an approval link. The old post approval is gone.

  - Spec sync. `PostVariantStatus` has `approval_required`, `approval_rejected` and `approval_unanswered`, and `PostStatus` has `approval_required` and `approval_not_met`. A variant carries `approved_at`. `ErrorCode` has `approval_rejected`, `approval_unanswered` and `approval_not_awaiting`.
  - Spec sync. `approvalLinksListItems` (`GET /v1/approval-items`) lists the `ApprovalItem`s that wait for the owner. `approvalLinksCreate` (`POST /v1/approval-links`) takes 1 to 50 `item_ids` on one YouTube connection and returns an `ApprovalLink` with the hosted page's `url`. With `opener_origin` set, the page posts an `ApprovalLinkMessage` to the window that opened it after each decision of the owner.
  - Spec sync. A comment create, edit or delete on a YouTube video returns a `StoredCommentWrite` (`object` `comment_write`) instead of the comment. `postsListCommentWrites`, `postsGetCommentWrite` and `postsWithdrawCommentWrite` read and withdraw comment writes. The webhook event `comment_write.completed` reports the end of one.
  - Spec sync. `postsDeleteVariant` (`DELETE /v1/posts/{id}/variants/{variant_id}`) deletes a variant, and `postsEditVariant` changes a waiting YouTube video's `connection_id`, `media` and more of its `settings`.
  - Removed with the old post approval: `postsApprove`, `postsReject`, `profilesSetRequiresApproval`, `PostApprovalStatus`, `Post.approval_status`, `Post.approval_decided_at`, `Profile.requires_approval`, the `approval_status` filter of `postsList` (and of `CalendarFilters` in `@postrun/react`), the `posts:approve` scope, the `approval_not_required` error code and the `post.approval_requested`, `post.approval_overdue` and `post.approved_late` webhook events.
  - `@postrun/js`: `openApprovalPopup(link)` opens an approval link in a popup, in the click, and resolves `{ status: 'decided', message }` with the owner's first decision, or `{ status: 'cancelled' }`. It accepts only a message from the popup, from the origin of the link's `url`, in the `ApprovalLinkMessage` shape. `variantPhase` returns `approval_required`, `approval_rejected` and `approval_unanswered`.
  - `@postrun/react`: `useApprovalItems`, `useCreateApprovalLink` and `useAskChannelOwner`, whose `ask({ item_ids })` creates the link with this page as `opener_origin` and opens it in a popup from the click. `useCommentWrites`, `useCommentWrite` and `useWithdrawCommentWrite`. On a YouTube video, `useCreateComment`, `useUpdateComment` and `useDeleteComment` return the comment write and leave the comment list unchanged.

### Patch Changes

- Updated dependencies [13b8590]
  - @postrun/js@6.9.0

## 6.8.0

### Minor Changes

- 0ba475c: Connect and upload links share one `Link` shape and one set of `links` operations.

  - Spec sync. `connectionsConnect`, `connectionsReconnect` and `mediaCreateUploadLink` return a `Link`: `{ id, kind, url, expires_at }` (the upload link as the media asset's `upload_link`). `url` is the hosted page; treat it as a secret. Each create takes `ttl_seconds`, `return_url`, `locale` and `branding` (`LinkBranding`, `LinkBrandingColors`). `connectionsConnect` takes `platforms`, 1 to 6 of them, and `allow_disconnect`.
  - Spec sync. `linksGet` returns a link's `LinkDetails` (`state` is `open`, `expired`, `revoked` or `used`), and `linksRevoke` revokes it.
  - Spec sync. A connect link runs its sign-in with your frontend token: `linksCreateConnectSession` returns the `ConnectSession`, `linksGetConnectStatus` returns the `ConnectStatus` of each platform of the link, and `linksDisconnect` deletes a connection when the link has `allow_disconnect`.
  - Spec sync. `ErrorCode` has `link_expired`, `link_used`, `link_revoked` and `human_check_failed`.
  - Spec sync. Post and account analytics carry audience breakdowns: TikTok `impression_sources`, `audience_countries`, `audience_types` and `video_view_retention`; YouTube videos `audience_ages`, `audience_genders`, `views_by_country` and `video_view_retention`; YouTube channels `audience_ages`, `audience_genders` and `views_by_country`; TikTok accounts `audience_ages`, `audience_genders`, `audience_countries` and `audience_cities`.
  - `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` create the link and start its sign-in session with `linksCreateConnectSession` when they prepare. `ConnectErrorReason` has `link_expired`, `link_used`, `link_revoked` and `link_invalid` for a link the API refuses.

### Patch Changes

- Updated dependencies [0ba475c]
  - @postrun/js@6.8.0

## 6.7.0

### Minor Changes

- d174d1a: A connect link carries one code, and the sign-in session is handed over only when the link is redeemed.

  - Spec sync. `POST /v1/profiles/{id}/connect` and `POST /v1/connections/{id}/reconnect` return a `ConnectLink`: `{ hosted_connect_url, connect_code, expires_at }`. They take `ttl_seconds` (60 to 604800, default 600), `locale` and `branding` (`ConnectBranding`). `hosted_connect_url` is `https://postrun.ai/connect?connect_code=…`, and `connect_code` is the only value in it. The Nango session fields and `connect_token` are gone from these responses. They no longer take an `Idempotency-Key`: a retried call makes a second link, and the unused one expires. The `connect_token` from a redeem cannot call them.
  - Spec sync. `connectionsRedeem` (`POST /v1/connect/redeem`, public, no token) takes `{ connect_code, claim }` and returns a `ConnectSession`: `{ connect_session_token, connect_host, provider_config_key, session_expires_at, connect_token, profile_id, platform, connection_id, return_url }`. Redeeming again with the same claim returns the same session. Another claim gets 409 `connect_link_used`; a link past `expires_at`, or whose session ended, gets 410 `connect_link_expired`; a failed sign-in start gets 502 `connect_session_unavailable`, and the link stays open. `ErrorCode` gains those three codes.
  - Spec sync. Agent tokens are typed: `tokensList`, `tokensGet` and `tokensRevoke`, with `AgentToken`, `ProfileScope` and `TokenScopes`. A request log's `source` can be `dashboard`.
  - `@postrun/js`: `createConnectClaim()` makes a `claim` for `connectionsRedeem`. Make one per link and keep it.
  - `@postrun/react`: `useConnect`, `useReconnect` and `<Connect>` create the link and redeem it when they prepare, so the click still opens the popup inside the user gesture. `ConnectErrorReason` gains `connect_link_expired`, `connect_link_used` and `connect_link_invalid` for a redeem the API refuses. `popup_blocked` is gone: a blocked popup ends in `cancelled`, and the next click tries again.

### Patch Changes

- Updated dependencies [d174d1a]
  - @postrun/js@6.7.0

## 6.6.0

### Minor Changes

- Sync to the API spec.

  - `posts:publish` is a token scope. A token with `posts:write` and no `posts:publish` saves posts only as drafts. Publishing, scheduling, retrying, unpublishing, editing a live post and writing comments need `posts:publish`. Add it to the `scopes` of any token that publishes.
  - Agent tokens are typed: `tokensList`, `tokensGet` and `tokensRevoke`, with `AgentToken`, `ProfileScope` and `TokenScopes`.
  - `operationsList` and `operationsGet` list the API's endpoints and return the full contract of one.
  - A post takes at most 20 `tags`, each at most 100 characters.
  - Comment routes cover YouTube.

### Patch Changes

- Updated dependencies
  - @postrun/js@6.6.0

## 6.5.0

### Minor Changes

- d3485bf: API sync: readiness problems are field errors, `schedule_at` on validate, and reconnect.

  - Spec sync. A `POST /v1/posts/validate` issue is now the shared `FieldError` (`{ field, code, detail, display_error, hint?, allowed?, got? }`), the same shape as a 422's `errors[]` item. `variant_index`, `path`, `message` and `platform` are gone: read the variant from `field`, such as `variants.0.settings.title`, or `schedule_at` for the post. Validate takes `schedule_at`, required when `publish` is `schedule` and refused when it is `now`. Instagram and Facebook take `cover_media_id` instead of `cover_url`. X polls lose `reply_settings` and replies lose `auto_populate_reply_metadata`. `content_kind` and Instagram `media_type` are gone; `PostType` gains `document`, `article` and `poll`. Resources carry an `object` literal and non-null timestamps. Request logs use `post_id` and `outcome.variants`. `POST /v1/connections/{id}/reconnect` is typed as `connectionsReconnect`, and `GET /v1/posts` takes `approval_status`, `platform`, `connection_id`, `tag`, `sort` and `order`.
  - `@postrun/js`: `parseFieldPath(field)` splits a field error's `field` into `{ variantIndex, path }`: `variants.0.settings.title` gives `{ variantIndex: 0, path: ['settings', 'title'] }`, `schedule_at` gives `{ variantIndex: null, path: ['schedule_at'] }`.
  - `@postrun/js`: `ValidationIssue` and `PostrunFieldError` are the generated `FieldError`, so `display_error` is always a string and `code` is the closed `ErrorCode` union. A field error with a code this SDK version does not know is left out of `fieldErrors`.
  - `@postrun/react`: `useValidatePost().validate` takes `schedule_at` and sends it.
  - `@postrun/react`: `useCalendar` filters by `approval_status`, `platform`, `connection_id` and `tag`, and sorts with `sort` and `order`.
  - `@postrun/react`: `useReconnect({ profileId, connectionId })` authorizes a connection again in-app, keeping its id and its scheduled variants. It returns the same `{ state, start, prepare, select, reset }` as `useConnect`. When your user authorizes a different platform account, it ends in `error` with the new `ConnectErrorReason` `account_not_available`.
  - `@postrun/react`: `TikTokPublishPanel` keeps Post disabled while validate reports a problem on the TikTok variant. Before, it read the removed `variant_index` and treated every variant as accepted.

### Patch Changes

- d3485bf: **A single tall photo is cropped as the feed crops it.** `<XPostPreview>` crops a photo taller than 3:4 to 3:4, and `<LinkedInPostPreview>` keeps one photo between 4:5 and 3:1. Before, a long screenshot stretched the card to its full height.
- Updated dependencies [d3485bf]
- Updated dependencies [d3485bf]
  - @postrun/js@6.5.0

## 6.4.0

### Minor Changes

- 51faa59: Comments on a published Facebook Page or Instagram post.

  - `useComments({ postId, variantId }, { parentId })` lists a post's comments, or the replies to one of them, with `loadMore()`.
  - `useCreateComment`, `useUpdateComment` and `useDeleteComment` write, reply to, edit, hide, show and delete comments. Retrying the same create or delete after a lost response reuses its `Idempotency-Key`, so it never runs twice. The result goes in the cached lists with no refetch. After an error the comments are read again.
  - `isOwnComment(platform, comment)` says whether the connected account wrote a comment.
  - `commentKeys` is the query-key factory for the cached comments.

- 43f539b: The profile, connection and TikTok creator info hooks now read through the generated TanStack Query options, so they share one cache with `profilesListOptions`, `connectionsGetOptions` and the rest.

  - `profileKeys`, `connectionKeys` and `tiktokKeys` are gone. Use the generated keys, such as `profilesListQueryKey({ client })`, with the `client` from `usePostrun()`.
  - `usePostrunQuery` types `error` as `Error`, which is what the client throws. It was typed as the response body.
  - These hooks cancel their request when the last component that uses it unmounts.

### Patch Changes

- Updated dependencies [43f539b]
  - @postrun/js@6.4.0

## 6.3.0

### Minor Changes

- 2811737: The post page: a variant's lifecycle, and editing or deleting a published YouTube video.

  - Spec sync. `PostVariant` gains `supported_actions`, the `PostVariantAction`s (`edit`, `unpublish`, `comment`) that can work on its published post now. Comments on a published post are typed: `postsListComments`, `postsCreateComment`, `postsUpdateComment` and `postsDeleteComment`, with `PostComment`, `PostCommentList`, `CommentWriteResult`, `DeletedComment` and `CommentAction`. `ErrorCode` gains `comments_unavailable`, `comment_failed` and five `facebook_reel_*` video codes. The YouTube privacy status, license and caption track are named types. `PATCH /v1/posts/{id}/variants/{variant_id}` also edits a Facebook Page post's `body`. `TrackedPost` gains `body`.
  - `@postrun/js`: `variantPhase(variant)` returns a `PostVariantPhase`: `waiting`, `publishing`, `processing`, `live`, `unknown` (published, but Postrun no longer holds the platform's details), `deleted`, `removed`, or `failed` with its `error` and whether the platform refused it (`onPlatform`).
  - `@postrun/js`: YouTube edit helpers. `youtubeVideoDetails(variant)` reads a video's title, description and visibility into a `YouTubeVideoDetails`. `youtubeVideoEdit(saved, draft)` builds the `EditPostVariantInput` with only what changed, or `null`. `youtubeVideoProblems(draft)` returns what YouTube would refuse in the title and description, with `YOUTUBE_TITLE_MAX_LENGTH` and `YOUTUBE_DESCRIPTION_MAX_LENGTH`.
  - `@postrun/js`: the YouTube Analytics note no longer says YouTube is still processing a published video. It says when watch time, engaged views and more arrive.
  - `@postrun/react`: `useEditPostVariant(postId)` and `useUnpublishPostVariant(postId)` change or delete a published variant on its platform. Retrying the same change after a lost response or a server error reuses its `Idempotency-Key`, so it never runs twice. The returned post goes in the post's cache and the post lists refresh. After an error the post is read again.
  - `@postrun/react`: `useConnect` and `Connect` report `reauth_required`, not `select_failed`, when your user left out a permission the platform needs. Ask them to connect again and allow every permission.

### Patch Changes

- Updated dependencies [2811737]
  - @postrun/js@6.3.0

## 6.2.0

### Minor Changes

- `usePostsInfinite` is now live. While a post it covers is publishing, and from the moment a scheduled one is due, it checks every 5 seconds and refetches the list when a post moves, so a post changes status, or joins and leaves a `status`-filtered list, with no manual refetch. It asks for the posts in flight only, one request however many pages are loaded, and nothing while no post is in flight or the tab is hidden. It also refetches when the window regains focus. Pass `{ live: false }` for the old behavior.

  `loadMore()` on every `*Infinite` hook no longer cancels a refetch in progress. It waits for it, then loads the next page.

### Patch Changes

- A profile picture that fails to load no longer shows the browser's broken-image icon in the post previews. Each preview falls back to the placeholder it shows for an account with no picture. If you pass your own `components.AvatarImg` to the X preview, it still handles its own load errors.
- Importing `@postrun/react` in plain Node ESM no longer throws `react-shadow did not provide a div host`.
- `YouTubePostPreview` uses the full width of the card: Subscribe sits at the right edge, the action buttons share the row, and the spacing is even.
  - @postrun/js@6.2.0

## 6.1.0

### Minor Changes

- 1683995: Spec sync. A post variant's `warning` (one `PostVariantError` or `null`) is now `warnings`, a list that is empty when there is nothing to report. YouTube captions, first comment, playlists, categories, editing a live video and unpublishing are now typed. X posts no longer take `settings.quote_tweet_id`, so `XPostPreview` drops the quoted-post card: the `quotedTweet` prop and the `XPreviewQuotedTweet` type are removed.
- 1683995: Every post preview (X, LinkedIn, Instagram, Facebook, TikTok, YouTube) now renders inside its own shadow root, so the page's CSS (Tailwind preflight, resets, global `img`/`svg`/`button` rules) can't change how it looks, and its styles can't leak into the page.

  - `className` and `style` now land on the element that holds the card (the shadow host), so sizing, margins and `--pr-*` palette overrides work as before; a class can no longer restyle the card's own border or radius.
  - Each `*PreviewRoot`, each `*PostPreview` and `ReelPreview` take `isolated` (default `true`). Pass `isolated={false}` when your own CSS must style the parts you render inside a Root.
  - `react-tweet` is now bundled with its styles, which the X preview renders inside its root. You no longer need your bundler to load react-tweet's CSS for the X preview.
  - YouTube cards take their font from `--pr-yt-font` (falling back to `Roboto, Arial, sans-serif`). Set that custom property on the preview, for example to a `next/font` variable, instead of passing `style.fontFamily`.
  - New dependency: `react-shadow`.

- 1683995: YouTube analytics.

  - Spec sync. `PostMetrics` and `AccountMetrics` gain YouTube: `YouTubePostMetrics` (`statistics`, YouTube's live view, like and comment counts, and `analytics`, YouTube Analytics' lifetime totals, `null` until YouTube has processed the video's first day) and `YouTubeAccountMetrics` (`statistics`, plus `daily` and `daily_by_content_type` for the last 90 Pacific-time days). `ErrorCode` gains `youtube_analytics_unavailable`. `RequestLog`, `RequestLogSummary` and `RequestLogError` are named types.
  - `hasAnalytics` and `hasPostAnalytics` are true for `youtube`.
  - `postMetricSections(metrics, postType)` returns a post's metrics by source, each `MetricSection` with a `title`, a `note` saying how current the numbers are, and its `rows`. A YouTube video has two: its live counts, and its YouTube Analytics totals, whose `rows` are `null` (and `note` says YouTube is still processing) until YouTube has them. TikTok, Instagram and Facebook posts have one untitled section. `postMetricRows` is deprecated: it flattens the sections, so a YouTube video's two "Views" rows can't be told apart.
  - Each `MetricSection` has `headline`, the few numbers to show first and largest (a post's views, reach and likes; a YouTube video's live counts), and `rows`, the rest. `postMetricRows` still lists every row, headline first, so a Facebook post's breakdowns now come last and a Facebook reel leads with plays, average watch time and new followers.
  - `postMetricSkeleton(platform, postType)` and `accountMetricSkeleton(platform)` return the sections and rows a read will have, with `null` values, so a loading state can draw the final layout.
  - `MetricRow.breakdown` is `true` on a metric whose value is a breakdown by type, even while it's `null`.
  - `accountMetricNote(metrics)` says how current an account's numbers are. It needs only `{ platform }`, so it can show while the numbers load.
  - `accountTrend` returns `breakdown`: the trend split by the network's own content types, one `MetricSeries` per type. A YouTube channel's daily views split into Videos, Shorts and Live; other networks return `[]`.
  - `MetricFormat` gains `minutes`.

- 1683995: YouTube composer support.

  - `@postrun/js`: `youtube-options` — `YouTubeOptionsValue` (the contract's YouTube settings, so editing keeps every saved setting), `youtubeMissingFields` / `youtubeOptionsReady` for the title, visibility and made-for-kids choices YouTube requires, `youtubeSettings` / `youtubeOptionsFromSettings`, `addYouTubeTags`, and YouTube's own wording: the visibility, made-for-kids and license choices, the COPPA notice, and the upload notice its API Terms of Service (§9.1) require beside the upload button.
  - `@postrun/react`: `YouTubePostPreview` — the Shorts player for a `short`, the watch page for a long-form video: the custom thumbnail (else the video's first frame), the title clamped as YouTube clamps it, the Unlisted/Private label, the channel, the description folded at three lines with its links, hashtags and timestamps highlighted, "How this was made" for altered content and "Comments are turned off" for a video made for kids. No invented views, dates or counts; before the video is ready it shows the player's shape and what it waits for. Composable through `YouTubePreviewRoot` and its parts. `YouTubeUploadNotice` renders the required upload notice. `tokenizeCaption` highlights a YouTube description (`'youtube'`). The watch page and Shorts player are adapted from `@gobrand/social-previews` (MIT).

### Patch Changes

- 1683995: `useConnect` and `<Connect>` no longer report a connect as cancelled while the user is still signing in. Google, X, LinkedIn, Facebook and Instagram sign-in pages cut the page's link to the popup, so the popup looked closed while it was still open, and a connect that then succeeded was reported as `cancelled`. The flow now waits for the platform's answer. Give users a Cancel button while `state.phase` is `connecting` and wire it to `reset()`: it ends the attempt, returns to `idle` and fires no callback. The platform's popup may stay open, so the user closes it themselves.
- Updated dependencies [1683995]
- Updated dependencies [1683995]
- Updated dependencies [1683995]
- Updated dependencies [1683995]
  - @postrun/js@6.1.0

## 6.0.1

### Patch Changes

- e698437: `media_type_mismatch` is replaced by five specific codes: `media_document_unsupported`, `media_document_not_alone`, `media_gif_not_alone`, `media_multiple_videos` and `media_photos_and_video`. YouTube posts with only images now get `media_kind_mismatch`.
- Updated dependencies [e698437]
  - @postrun/js@6.0.1

## 6.0.0

### Major Changes

- 24024a8: **`postsValidate` now tells a composer how much of each platform limit a post uses, so the SDK holds no limits and counts nothing.**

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

### Minor Changes

- a2d9ab6: **`<XPostPreview>` shows 5 to 20 photos the way X does now.** One to four photos keep the grid. Five or more are a row of 4:5 cards you drag sideways, the first lined up with the text and the next one peeking in, with X's round arrows on hover. Before, the preview showed only the first four.

### Patch Changes

- Updated dependencies [24024a8]
  - @postrun/js@6.0.0

## 5.0.0

### Major Changes

- de26745: **Ads connections are gone, and two connect fields have new names.** Update your code if it reads any of these.

  Removed:

  - `Connection.kind` and the `ConnectionKind` type. Every connection is a social posting account now, so there is nothing to tell apart.
  - `ConnectionsFilter.kind` in `@postrun/react`. Filter connections by `status` instead.
  - `Connection.currency` and `DiscoverableAccount.currency`.
  - The `meta_ads`, `google_ads` and `tiktok_ads` values of `platform`. They could no longer be connected.

  Renamed:

  - `nango_host` is now `connect_host` on the connect-session response from `POST /v1/profiles/{id}/connect`.
  - The `nango_connection_id` filter on `GET /v1/profiles/{id}/connections` is now `grant_id`.

  If you use `useConnect()` or `<Connect>` from `@postrun/react`, upgrade to 5.0.0 and there is nothing else to change: they read the new names for you. Earlier versions can no longer complete an embedded connect.

### Patch Changes

- Updated dependencies [de26745]
  - @postrun/js@5.0.0

## 4.7.0

### Minor Changes

- 7d83a68: Sync the SDK to the current API spec, and give apps the error detail the API already sends.

  - **Spec sync.** `ErrorCode` gains `connection_required`, `media_gif_too_many_frames`, `media_resolution_too_high`, `invalid_connection_platform` and `duplicate_connection`, and drops `connection_removed`, `media_resolution_too_low` and the approval-chain codes. Approvals are one status per post now: `profilesSetApprovalSteps` is replaced by `profilesSetRequiresApproval`, and `zTokensMintBodyChecked` is removed (tokens no longer carry `sub`). Post variants lose `schedule_at` and gain `warning` and `platform_status`. X takes up to 20 images.
  - **Facebook video.** Facebook settings take `video_format`: `reel` posts a Reel (3 to 90 s), `video` posts an ordinary Page video (up to 20 min, any shape). Scheduling or publishing a post with a video requires it; a draft saves without it. The codes `facebook_reel_processing` and `facebook_reel_failed` are renamed `facebook_video_processing` and `facebook_video_failed`.
  - **`<FacebookPostPreview>` follows `video_format`.** A video shows as a Reel only when `video_format` is `reel`, whatever its shape, and as a feed video otherwise. Before, a vertical video always showed as a Reel.
  - **LinkedIn drafts without `visibility`.** A draft may omit LinkedIn's `settings` and `visibility`; scheduling or publishing still requires `visibility`.
  - **`media_upload_abandoned`.** A new `ErrorCode`: a direct upload not completed within 24 hours fails with it, and the file must be uploaded again as a new media asset.
  - **`PostrunError.displayError`.** The API's end-user line (`display_error`), ready to show as-is. Each `fieldErrors` item carries its own `display_error`.
  - **`PostrunNetworkError`.** A request that never reached Postrun (offline, DNS, dropped connection) throws `PostrunNetworkError` instead of a status-0 `PostrunError`, with the original error as `cause`. Uploads throw it too, both for the signing calls and for part uploads that got no response. Other upload failures still throw `UploadError`, whose `cause` is now the original error rather than its message.
  - **`useMediaUpload` `onCreated`.** Pass `onCreated(media)` to `add(file, options)` to get each file's media record as soon as it exists, before its bytes finish uploading.
  - `pnpm --filter @postrun/js spec:check <path-to-api-openapi.json>` fails when the SDK's spec differs from the API's.

### Patch Changes

- Updated dependencies [7d83a68]
  - @postrun/js@4.7.0

## 4.6.0

### Minor Changes

- TikTok: send the AI-generated label (`is_ai_generated`) on photo posts too, and show its toggle in the publish panel for every TikTok post. TikTok added the field to photo posts on 2026-11-27.

### Patch Changes

- Updated dependencies
  - @postrun/js@4.6.0

## 4.5.1

### Patch Changes

- 2f03bab: Previews look like today's X and LinkedIn feeds.

  - **X card is a feed post, not a tweet embed.** One header line (name, badge,
    @handle, "· now", "⋯" on the right), a 40px avatar column with the text,
    media and actions beside it, text at 15px on 20px, and six icon-only actions:
    reply, repost, like, views, bookmark, share. No X logo or Follow button. Dark
    mode is X's black (`#000`), not the old navy, in every theme. Media corners are
    16px. A connection without a username shows "Name · now" (no bare "@").
    `XPreviewRoot` now draws the avatar, so custom parts sit beside it.
  - **LinkedIn photo layouts follow LinkedIn's rule.** From three photos on, a
    landscape first photo spans the top with the rest in one row below; a
    portrait or square one takes the left column with the rest stacked on the
    right. Five or more show four tiles, the last with "+N"; pins and "+N" clicks
    work as before.
  - **LinkedIn's actions fit narrow cards.** Under 400px wide, each icon sits over
    a 12px label, as in LinkedIn's app, so "Send" is never cut off.

- Updated dependencies [2f03bab]
  - @postrun/js@4.5.1

## 4.5.0

### Minor Changes

- f180d9a: Previews are ready for hosts that review posts.

  - **Every card takes a `mediaOverlay` and `onMediaClick`.** The overlay is drawn
    over each photo, video, mosaic tile, grid cell, document page and Reel, and is
    placed over the whole photo (`coverBox`), so a spot saved on the photo lands in
    the same place whatever the crop. Clicks pass through it except on elements
    that set `pointer-events: auto`. A photo is clicked through a transparent
    button named by its alt text; "+N" is named "3 more photos" and reports the
    first hidden photo. A video with its own controls keeps its clicks.
  - **`hideCounts`** draws actions as icons only. **`theme="inherit"`** follows the
    host's `color-scheme`.
  - **New `FacebookPostPreview`,** built from parts like the others:
    - photo, and grids for 2/3/4/5+ photos;
    - video and Reel;
    - link card;
    - "See more".
  - **New `XLinkCard` part.**
  - **`tokenizeCaption(network, text)`:** each network's hashtag, link and mention
    rules, shared by the cards and the host's editor. `network` is the SDK
    platform: `'x' | 'linkedin' | 'instagram' | 'tiktok' | 'facebook_page'`.
  - **Instagram crops as it will publish:** the feed frame takes the first photo's
    shape, kept between 4:5 and 1.91:1, for every carousel slide (was always 1:1).
  - **Fixes:**
    - an X caption is always drawn as text, never parsed as HTML;
    - X photos and the header no longer link to an empty x.com status, and the
      quoted card is drawn only when `settings.quote_tweet_id` is set;
    - X video shows its first frame.
  - **Breaking for anyone who builds `ResolvedMedia` by hand:** it now carries the
    media asset's `id`.
  - **X draws its own media and header,** so `components.MediaImg` now reaches only
    the react-tweet parts you render yourself; `AvatarImg` still applies.

### Patch Changes

- Updated dependencies [f180d9a]
  - @postrun/js@4.5.0

## 4.4.0

### Minor Changes

- 1ea3350: Post approval chains. `postsApprove` and `postsReject` (plus their TanStack Query mutation options) approve or reject a post's current approval step, and `profilesSetApprovalSteps` sets a profile's default steps. Posts and profiles gain `approval_steps`, and tokens gain the `posts:approve` scope. `zTokensMintBodyChecked` adds the one rule the spec can't express: a token with `posts:approve` must name its `sub`.

### Patch Changes

- Updated dependencies [1ea3350]
  - @postrun/js@4.4.0

## 4.3.0

### Minor Changes

- a8a21f3: Composable post previews. Every preview is now a `Root` plus parts you can
  reorder, drop, or replace: `XPreviewRoot` / `LinkedInPreviewRoot` /
  `InstagramPreviewRoot` / `TikTokPreviewRoot`, their `Header` / `Body` / `Content` /
  `Actions` parts, and a data hook per network (`useXPreview()`, …) so your own parts
  render from the same data. `<XPostPreview>` and the other ready-made previews keep
  their props and output; each is now its Root composing the default parts.

  Fixes. `XPostPreview` no longer crashes the page when a media URL is
  relative (react-tweet parsed every src with `new URL()`). The Instagram feed card
  shows Instagram's loading grey instead of a black flash while media loads.
  `MediaResource` is now exported from `@postrun/react` for typing a preview's
  `media` prop. A preview's `variant` now needs only what the preview reads
  (`platform`, `body`, `media`, and optional `settings`), so you no longer pass
  `connection_id` or LinkedIn's `visibility`, and you can spread new draft media
  into a fetched variant. The README documents the post previews and how
  `theme="auto"` behaves.
  Caption folds on Instagram, TikTok, and LinkedIn now cut at a whole word with
  "… more" inline at the end of the last line (LinkedIn at three lines, the others
  at two), so a caption cut after a full stop no longer shows "order.…".

### Patch Changes

- @postrun/js@4.3.0

## 4.2.0

### Minor Changes

- YouTube (videos and Shorts). Regenerated from the API spec: `youtube` joins
  `PostPlatform` and `ConnectablePlatform`, `short` joins `PostType` (derived by the
  server from the video's duration and size), and `YouTubePostSettings` types the
  variant's native settings (`title`, `privacy_status`, `tags`, `category_id`,
  `thumbnail_media_id`, `self_declared_made_for_kids`, `contains_synthetic_media`).
  `buildCreatePost` / `buildUpdatePost` accept a `youtube` channel, `isPostPlatform`
  and `POST_PLATFORMS` include it, and `YouTubePostVariant` is exported. New error
  codes: `youtube_long_upload_not_allowed`, `youtube_not_authorized`,
  `youtube_daily_limit_reached`, `youtube_upload_failed`, `youtube_upload_unconfirmed`,
  `youtube_video_rejected`, `youtube_processing_failed`, `youtube_thumbnail_failed`.

### Patch Changes

- Updated dependencies
  - @postrun/js@4.2.0

## 4.1.0

### Patch Changes

- Updated dependencies [d57104a]
  - @postrun/js@4.1.0

## 4.0.0

### Major Changes

- TikTok moves to the TikTok Accounts API (see `@postrun/js@4.0.0`).
  - `TikTokPublishPanel` renders the audience select for photo posts only; a video is ready to post without one.
  - `TikTokPostPreview` reads `is_branded_content` / `is_brand_organic` / `is_ai_generated` (renamed from `brand_content_toggle` / `brand_organic_toggle` / `is_aigc`).
  - **Breaking:** `TikTokOptionsValue.aigc` is now `ai_generated`.
  - Copy no longer claims the Content Posting "Required UX" mandates.
  - **Breaking:** removed `useAdTree` and its `UseAdTreeParams` / `UseAdTreeResult` types — the API no longer serves ads (removed 2026-10-09).

## 3.2.0

### Patch Changes

- Updated dependencies [d1e68e9]
  - @postrun/js@3.2.0

## 3.1.0

### Minor Changes

- Add `media_upload_invalid_parts` to the typed error-code union. `POST /v1/media/{id}/multipart/complete` now returns a typed 422 for malformed/duplicate/out-of-order/undersized parts (previously a generic 500), so customers can branch on it. Regenerated from the API OpenAPI spec.

### Patch Changes

- Updated dependencies
  - @postrun/js@3.1.0

## 3.0.0

### Major Changes

- Post shape is now server-derived from the media — the customer never declares it.

  The API no longer accepts `post_type` on a write variant, or LinkedIn
  `content_kind` / Instagram `media_type` in write `settings`. The server derives
  the shape from each asset's byte-detected kind and surfaces it (nullable) only on
  the READ variant (`post_type`, plus LinkedIn `content_kind` / Instagram
  `media_type`).

  - **`MediaInput` is now `{ id }`** (the required `kind` is gone) — attach an
    uploaded asset by id and the server figures out the shape:
    `create({ channels: { instagram: { settings: {}, media: [{ id: asset.id }] } } })`.
  - **`ChannelConfig.postType` override removed**, and the client-side
    `derivePostType` is gone — the composed write body never sends `post_type`,
    `content_kind`, or `media_type`.
  - **`PostTypeFor<P>` is replaced by `PostType`** (the closed shape union, derived
    from the read variant).
  - **Preview components** derive the visual shape from the resolved media +
    settings sub-objects, so they accept both compose (write) and fetched (read)
    variants unchanged.
  - **`<TikTokPublishPanel>` / `<TikTokCaptionField>`** now take a `postType:
PostType` prop (the shape the composer is building) instead of reading it off
    the write variant; `captionMaxFor` accepts `PostType`.
  - Removed error code `content_kind_mismatch` (the declared-vs-derived mismatch no
    longer exists).

### Minor Changes

- Fix client-side validation of conversion events.

  - **Timestamps with timezone offsets now validate.** Every `date-time` field
    (e.g. a conversion's `event_timestamp`, a post's `schedule_at`) is generated as
    `z.iso.datetime({ offset: true })`, so a valid RFC 3339 timestamp with an offset
    like `2026-06-21T14:32:00-04:00` validates client-side exactly as the API accepts
    it (previously the generated validator was UTC-`Z`-only and would false-reject it).
  - **New `conversionEventSchema`** (from `@postrun/js/schemas`) layers the API's
    cross-field rules — each conversion needs at least one match signal (gclid /
    gbraid / wbraid / user_data), and each `user_data` identifier needs at least one
    of email / phone / address — on top of the generated `zGoogleAdsConversionEvent`.
    Use it to validate a conversion before sending, the same way the API does.

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @postrun/js@3.0.0

## 2.25.0

### Minor Changes

- Google Ads: conversion history list, structured error `source`, and consistent
  bare-id parent references.

  - **Conversion history list** — new `googleListConversionRequests`
    (`GET /google/{connection_id}/conversions`) returns the recent real conversion
    sends on a connection (newest first), each `{ request_id, conversion_action_id,
event_count, created_at }`; deep-link any row to its live per-destination status
    via `googleGetConversionStatus`. New importable type `GoogleAdsConversionRequest`.
  - **Structured error `source`** — every error now carries one importable
    `ErrorSource` (`{ platform, platform_code?, field?, value?, platform_request_id? }`)
    on `PostrunError.source`, surfacing the platform's own field-level reject detail
    (Google Ads + the Data Manager conversion API) instead of dropping it. A
    multi-field reject lists every offending field on `errors[]`.
  - **Consistent bare-id parent references** — create bodies for ad groups, keywords,
    and ads now take a bare numeric parent id (e.g. `campaign: "123"`,
    `ad_group: "456"`), matching `campaign_budget` — so a created entity's id drops
    straight into the next create. A full `resource_name` is rejected at the boundary.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.25.0

## 2.24.0

### Minor Changes

- Correct the Google Ads conversion SEND contract (live-verified against the Data
  Manager API). `event_source` is now a REQUIRED field on each conversion event
  (WEB / APP / IN_STORE / PHONE / MESSAGE / OTHER — Google rejects a missing one);
  postal `address` requires all four parts (`given_name` / `family_name` /
  `region_code` / `postal_code`) with `region_code` as an ISO 3166-1 alpha-2 code;
  `event_timestamp` accepts a timezone offset (e.g. `+05:30`), not just `Z`. The
  conversion status read now returns an empty `destinations` array (poll again) for
  the first ~minute after a send, while Google registers the request, instead of an
  error.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.24.0

## 2.23.0

### Minor Changes

- Add Google Ads conversion SEND + STATUS (Data Manager API). New SDK functions
  `googleSendConversions` (POST `/google/{connection_id}/conversions:send`) and
  `googleGetConversionStatus` (GET `/google/{connection_id}/conversions/status`),
  plus named, importable types: `GoogleAdsConversionConsent`,
  `GoogleAdsConversionUserIdentifier`, `GoogleAdsConversionEvent`,
  `GoogleAdsSendConversionsResult`, `GoogleAdsConversionStatusReason`,
  `GoogleAdsConversionWarning`, and `GoogleAdsConversionStatus`. Send plaintext
  identifiers (email / phone / address) — they're hashed server-side; pass
  `dry_run: true` to validate against Google without sending.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.23.0

## 2.22.0

### Minor Changes

- Sync the generated client to the current Postrun API spec:

  - **Removed the Google Ads offline conversion-upload operation** (`googleUploadConversions`, `POST /google/{connection_id}/conversion-uploads`). Google blocked `UploadClickConversions` in the Google Ads API on 2026-06-15; offline conversion import moves to the Data Manager API. Conversion **actions** and **goals** are unchanged.
  - **Removed the per-variant `crop_box` field** from post media inputs/resources. It was never applied at publish; use the media asset's own dimensions.
  - **Narrowed a post variant's `error.code`** to the typed publish-error union (was a loose `string`), so it can be branched on directly.
  - Error-type fidelity improvements on the request-log `error` shape.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.22.0

## 2.21.0

### Minor Changes

- Google Ads reads: status filter, campaign budget, and keyed metric/segment maps.

  - **`status` filter** on `GET /v1/google/{conn}/ads/tree` and the `ad-groups`/`ads`/`keywords` lists — a typed `GoogleAdsReadStatusFilter` (`Array<'ENABLED' | 'PAUSED' | 'REMOVED'>`). **Omit it to get the default view (everything except `REMOVED`)**, matching Google Ads' own default; pass it to narrow to specific serving states.
  - **`budget_micros`** on the ad-tree **campaign** node (the campaign's average daily budget in micros; `null` at ad_group/ad/keyword levels).
  - **Keyed metric/segment maps** — `GoogleAdTreeNode.metrics`, `GoogleAdsInsightsRow.metrics`, and `GoogleAdsInsightsRow.segments` are now **keyed objects** (`{ clicks?: number | null; … }`) instead of a loose `{ [key: string]: number | null }`, so each metric/segment is individually typed and autocompletes.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.21.0

## 2.20.0

### Minor Changes

- Google Ads tree hook + first-class idempotency.

  - **`useAdTree` (`@postrun/react`)** — renders the Google Ads campaign → ad_group → ad/keyword tree from `GET /v1/google/{conn}/ads/tree`. Fetches the campaign level plus one query per expanded campaign (controlled `expanded`) and groups the flat nodes; changing `since`/`until`/`metrics` refetches. Stable references (memoized).
  - **`groupAdTree` + `AdTreeNode` (`@postrun/js`)** — pure helper that groups the flat `GoogleAdTreeNode[]` into a nested tree by `parent_id` (a node whose parent is absent is a root, so campaign-level and per-campaign subtree pages group + merge correctly).
  - **Typed `Idempotency-Key` header** — every idempotent write now exposes an optional, typed `Idempotency-Key` parameter (with the `IdempotencyKey` type + `zIdempotencyKey` validator), regenerated from the spec.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.20.0

## 2.19.0

### Minor Changes

- Google Ads tree-ready reads + targeting completeness.

  - **Insights leaf levels** — `POST /v1/google/{conn}/insights` now supports `ad` and
    `keyword` levels (alongside account/campaign/ad_group), each row carrying `parent_id`
    so a campaign→ad-group→ad/keyword tree is assemblable, plus a level↔filter matrix
    (leaf levels require `ad_group_id`). New named types `GoogleAdsInsightLevel/Metric/Segment`.
  - **List parent filters** — `ad-groups?campaign_id=`, `ads?ad_group_id=`, `keywords?ad_group_id=`
    for lazy per-branch loading.
  - **Named entity components** — `GoogleAdsAdGroup`, `GoogleAdsAd`, `GoogleAdsKeyword`,
    `GoogleAdsAudience` (and the criteria/insights shapes) are now single named SDK types.
  - **Audience discovery** includes `custom_audience`; campaign targeting-setting is
    read-merge-write (no longer wipes other dimensions).

  All exposed as typed TanStack Query options (`googleListAdGroupsOptions`,
  `googleGetInsightsOptions`, `googleListAudiencesOptions`, …) via `@postrun/react`.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.19.0

## 2.18.0

### Minor Changes

- Add a generated TanStack Query layer for every API operation.

  - `@postrun/js/query` exposes `*Options` (query) and `*Mutation` factories generated
    by Hey API's `@tanstack/react-query` plugin — one per operation, fully typed from
    the OpenAPI spec (Google Ads campaigns/ad-groups/ads/keywords/insights, the new
    targeting criteria + audiences, plus posts/media/profiles/connections/webhooks).
    `@tanstack/react-query` is an optional peer of `@postrun/js`, so non-react
    consumers never pull it.
  - `@postrun/react` re-exports those options and adds `usePostrunQuery` /
    `usePostrunMutation` — sugar that injects the provider's configured client
    (Bearer via `getToken`) and its isolated `QueryClient`, so a customer composes
    any endpoint with no per-endpoint wrapper and no global client.
  - Spec synced with the new Google Ads targeting endpoints (geo/language + demographics
    - audiences + targeting-setting).

### Patch Changes

- Updated dependencies
  - @postrun/js@2.18.0

## 2.17.0

### Minor Changes

- Rewrite the media uploader as a resilient, resumable multipart upload.

  The single-PUT `uploadToTarget` is replaced by a framework-agnostic `uploadFile`
  built on `@uppy/core` + `@uppy/aws-s3` (headless). It drives a chunked S3
  multipart upload against the API's signing endpoints — `createMultipartUpload`
  returns the cached create-response session (no extra round-trip), `signPart`,
  `listParts` (resume after a dropped connection), `completeMultipartUpload`, and
  `abortMultipartUpload` — owning chunking, parallel parts, per-part retry, resume,
  and progress. `useMediaUpload` consumes it transparently.

  - New: `uploadFile(file, { mediaId, session, client, onProgress?, signal? })`,
    `UploadFileOptions`, and the `MultipartSession` type.
  - Removed: `uploadToTarget`, `UploadToTargetOptions`, and the `UploadTarget` type
    (the create response now returns a multipart `upload` session); the `axios` and
    `p-retry` dependencies are dropped from `@postrun/js`. `UploadError` stays but
    now carries the underlying failure as `cause`.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.17.0

## 2.16.0

### Minor Changes

- Regenerate from the improved media typing; drop the resolver's bridge type.

  The spec now `$ref`s the shared `Media` component for the nested asset on a
  fetched post (`variant.media[].media`), so it's the SAME named type as
  `MediaResource` (from `GET /v1/media`) — no longer a structurally-identical
  duplicate.

  - Regenerated the client (`types.gen.ts`/`zod.gen.ts`) from the refreshed spec.
  - `media-resolver.ts` drops the `InlineAsset`/`PreviewAsset` `Pick` bridge that
    existed only to reconcile the two duplicate types — it now uses `MediaResource`
    directly (140 → 107 lines). Behavior unchanged; all preview tests green.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.16.0

## 2.15.0

### Minor Changes

- Regenerate the SDK from the improved OpenAPI spec (shared components).

  The API now emits shared `components.schemas` with `$ref` reuse (21 named
  components, was 1) instead of inlining every shape. Regenerating the client
  collapses the duplication:

  - `types.gen.ts` and `zod.gen.ts` shrink by ~8,000 lines net — reused shapes
    (`Media`, `Connection`, `Post`, `PostVariant`, …) are now single named types
    referenced everywhere, not re-inlined at each use site.
  - Better DX: hover/IDE shows a named `Media`/`Connection`/etc. instead of a giant
    inline object literal, and the nested asset on a fetched post
    (`variant.media[].media`) is the same `Media` shape as `GET /v1/media`.
  - Public types are unchanged in shape (all hand-written derivations still resolve);
    this is an internal codegen cleanup with no API surface change.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.15.0

## 2.14.0

### Minor Changes

- Simpler preview API — render from the SDK `MediaResource`, never a local `File`.

  Each `*PostPreview` now takes the post `variant` + the SDK `Connection` (the author
  derives from it) + optional uploaded `media: MediaResource[]` for compose. A fetched
  (read) variant carries its assets inline, so previewing a post from `usePost` needs
  no media plumbing at all.

  - **Pixels resolve from `MediaResource` only** via the new pure `resolveVariantMedia`
    (exported) — it reads the per-platform rendition URL and returns an honest
    `ResolvedMedia` with `state: 'ready' | 'processing'`. A still-processing asset shows
    the shared "Processing media…" tile (no fake spinner, no broken `<img>`).
  - **Author derives from the `Connection`** (`avatar_url`/`username`/
    `external_account_name`); only `verified` and LinkedIn `headline` stay caller-supplied
    (the fields the API doesn't store).
  - **Removed**: the local-`File`/object-URL path (`useResolvedMedia`, the `File`-based
    `toPreviewMedia`), and the hand-built author types (`PreviewMedia`, `XPreviewAuthor`,
    `LinkedInPreviewAuthor`, `InstagramPreviewAuthor`, `ConnectionIdentity`). Net code
    reduction; the preview surface is smaller.

  **Breaking** (no consumers yet): preview props are now `{ variant, connection, media? }`
  instead of `{ variant, author, media }`, and `media` is `MediaResource[]`, not
  `PreviewMedia[]`.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.14.0

## 2.13.0

### Minor Changes

- Regenerate the SDK for enriched read-post media.

  A fetched post's variant media now carries the full `MediaResource` inline
  (`variant.media[].media` — id, kind, content_type, status, `per_platform`
  renditions, …), so reading a post no longer needs a separate `GET /v1/media` per
  attachment to resolve URLs/dimensions. The regenerated client + Zod validators
  reflect the enriched shape; the change is additive.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.13.0

## 2.12.0

### Minor Changes

- Add a framework-agnostic `uploadToTarget()` to `@postrun/js`.

  Upload a file's bytes straight to a signed upload target from any frontend (an
  agent, a non-React app) without a backend — the PUT-with-progress logic no longer
  lives only inside the React hook.

  - `uploadToTarget(file, target, { onProgress?, signal?, retries? })` — `target` is
    the SDK-derived `UploadTarget`; progress via XHR (axios); cancellation via
    `AbortSignal`. Retries are composed with `p-retry`: network errors, 5xx, and 429
    retry; any other 4xx (e.g. an expired signed URL) is terminal; an aborted signal
    stops immediately. Throws `UploadError` (with the HTTP status) on a hard failure.
  - `UploadError` now lives in `@postrun/js` (still re-exported from `@postrun/react`
    — public surface unchanged).
  - `@postrun/react`'s `useMediaUpload` now reuses `uploadToTarget` (the duplicated
    PUT/progress/retry code is gone); `axios`/`p-retry` moved to `@postrun/js`.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.12.0

## 2.11.0

### Minor Changes

- Typed read variant — previews now accept a fetched post with no transform.

  The API's read variant is now a typed discriminated union (its `settings` are typed
  per platform on read, matching the write contract), so the SDK regenerates with a
  fully-typed `PostVariant` instead of an opaque settings blob.

  - **Previews accept the read shape.** Every `*PostPreview`'s `variant` prop is
    widened from the compose-time write variant to **write | read** — so you can pass
    a post straight from `usePost`/`usePosts`/the calendar with no glue:
    `<XPostPreview variant={post.variants[0]} … />` now type-checks and renders.
  - New exported types: `ReadPostVariant<P>`, `XPreviewVariant`,
    `LinkedInPreviewVariant`, `TikTokPreviewVariant`, `InstagramPreviewVariant`.
  - Regenerated `@postrun/js` client (`types.gen.ts`/`zod.gen.ts`) from the refreshed
    OpenAPI spec.

  No transform/adapter needed — the typed contract made read↔preview symmetry free.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.11.0

## 2.10.0

### Minor Changes

- Polish the post-preview empty / processing states to the Linear/Vercel bar, with
  zero layout shift across networks:

  - **Stable card width (the layout-shift fix).** The Instagram and LinkedIn cards
    used `maxWidth` with no `width`, so they shrank to their content — an empty post
    collapsed to a fraction of a populated card's width. Both now pin `width: 100%`
    (capped at the network's feed width), so the empty, processing, and loaded states
    render at identical dimensions. Verified: IG card 470px / media box 468×468 across
    all three states.
  - **Instagram empty / processing.** Replaced the solid-black void (and the generic
    placeholder icon) with Instagram's authentic media-loading grey skeleton — a quiet
    "No media yet" line, a shimmer while pixels resolve, in the always-reserved 1:1
    frame. The Reel card gets the same treatment.
  - **X empty state.** Shows X's own "What's happening?" prompt (muted) in the body
    slot, aligned via react-tweet's body CSS variables and theme-aware secondary color,
    instead of a hollow header + action bar.
  - **LinkedIn empty state.** Shows LinkedIn's "What do you want to talk about?" prompt
    when the post has no commentary, media, or rich unit. Single images now reserve
    their natural aspect ratio (when dimensions are known) to avoid a load-time jump.
  - **Shared `MediaPlaceholder`.** Extracted the empty/processing tile every card uses
    (TikTok now consumes it too), so the treatment stays consistent and icon-free.

  `ReelPreview` gains an additive optional `pending` prop.

### Patch Changes

- @postrun/js@2.10.0

## 2.9.0

### Minor Changes

- Code-review fixes across all four previews (quality, SDK-driven types, robustness, perf).

  - **X media now renders the original src.** `react-tweet`'s `getMediaUrl` rewrites
    the path + appends `?format=&name=` (only valid for `pbs.twimg.com`), which 404'd
    customer-CDN images and broke compose-time `blob:` URLs. A `MediaImg` that maps
    react-tweet's transform back to our raw url fixes it (tested).
  - **Author types are now SDK-driven.** `XPreviewAuthor` and `LinkedInPreviewAuthor`
    derive `username`/`avatar_url` from the SDK `Connection` (like `InstagramPreviewAuthor`);
    `name`/`headline`/`verified` remain caller-supplied (the fields our API doesn't
    store). **Breaking:** `handle`→`username`, `avatarUrl`→`avatar_url`.
  - **`LinkedInVisibility`** now derives from the contract instead of a hand-listed union.
  - **Consumability:** `ResolvedMedia`, `ConnectionIdentity`, and `ReelPreviewProps`
    are now exported from the package root.
  - **`ReelPreview`:** added `'use client'`, uses the shared `ExpandableText` fold
    (no silent truncation), handles a null `username`, and exports its props.
  - **Robustness:** Instagram `Caption` handles a null username; `isReel` keys off the
    authoritative `post_type` only; `FeedMedia` carousel keys are stable across reorder.
  - **Perf:** hoisted the theme `paletteVars` + LinkedIn body colors to module consts;
    memoized LinkedIn `linkify`/`mentionNames`.
  - **a11y:** TikTok audience `<select>` is labelled; the options `Row` only renders a
    `<label>` when it targets a control; LinkedIn hashtags no longer scroll-to-top.
  - **Tests:** `ExpandableText` (fold), LinkedIn PostBody collapse + content-kind
    dispatch, Instagram `isReel` negative case, X raw-media src.

### Patch Changes

- @postrun/js@2.9.0

## 2.8.0

### Minor Changes

- Add the Instagram preview (feed + reel), unify the caption fold, and make
  `theme="auto"` consistent across every card.

  `@postrun/react`:

  - **`InstagramPostPreview`** — a clean-room, schema-driven Instagram preview
    covering everything the API supports: a **feed** post (single image / swipeable
    carousel via Embla) and a **reel** (9:16 video). Header with avatar, username,
    verified seal, and collaborators; the action row (like/comment/share/save — no
    fabricated counts); a bold-username caption; the reel's audio label. Light/dark/
    `auto` themed; the reel is always dark. Identity (`InstagramPreviewAuthor`) is
    **SDK-driven** — `username`/`avatar_url` derive from the `Connection` type.
  - **Caption fold polish** — a single shared `ExpandableText` powers the
    "more"/"less" fold for the Instagram and TikTok captions: expands to the FULL
    text with **no inner scrollbar** (removed TikTok's `max-height`/scroll).
  - **`theme="auto"` now resolves identically on every card** — the CSS-variable
    cards (LinkedIn, Instagram, the TikTok panel) follow the OS color scheme via CSS
    `light-dark()` + `color-scheme`, matching how `react-tweet` (X) resolves `auto`.
    No more JS-after-mount flash or X-vs-LinkedIn divergence.

  `@postrun/js`:

  - `InstagramPostVariant` type (derived from the contract).

### Patch Changes

- Updated dependencies
  - @postrun/js@2.8.0

## 2.7.0

### Minor Changes

- Add `toPreviewMedia(items)` — the bridge from `useMediaUpload`'s `MediaUploadItem[]`
  to the preview cards' `PreviewMedia[]`.

  Both shapes are SDK-owned (the hook produces one, every preview card consumes the
  other), so this mapping belonged in the SDK instead of being hand-written by every
  `useMediaUpload` + preview consumer. It passes the local `File` (so a preview
  renders immediately, before and after upload settles), derives `kind` from the
  detected `media.kind` (else the file MIME), drops documents and unidentifiable
  files (not previewable), and fills `width`/`height`/`alt` from the settled asset.

### Patch Changes

- @postrun/js@2.7.0

## 2.6.0

### Minor Changes

- X preview: render polls + bring it to the same bar as TikTok/LinkedIn.

  `@postrun/react`:

  - `XPostPreview` now renders the one missing content surface — **polls**
    (`settings.poll`): the 2–4 options as X's pre-vote outlined pills plus an honest
    "0 votes · <time left>" footer (no fabricated counts). Poll is mutually
    exclusive with media/quote/card (per the contract), so it renders in their place.
  - `XPoll` exported for recomposition. (`card_uri` stays unrendered — it's an opaque
    Cards-API reference with no client-renderable content.)

  `@postrun/js`:

  - `xPollDurationLabel(durationMinutes)` + the `XPoll` settings type (derived from
    the contract) — the poll card's "time left" label.

  The rest of the X preview already rode on `react-tweet` (the real X card) with a
  pure, cast-free schema→tweet mapper; this fills the content gap and adds the poll
  test coverage.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.6.0

## 2.5.0

### Minor Changes

- LinkedIn preview: render the rich `content_kind`s (article, poll, document) + resync the OpenAPI spec.

  `@postrun/react`:

  - `LinkedInPostPreview` now renders every `content_kind`, not just text/image/video:
    - **`ArticleCard`** — the link share card (source domain, headline, description,
      optional thumbnail), driven from `settings.article`.
    - **`Poll`** — the question + 2–4 pre-vote option pills + "0 votes • <duration>"
      footer (no fabricated counts), driven from `settings.poll`.
    - **`DocumentCard`** — the document unit (first-page cover or a document
      affordance + a dark caption bar with the title), driven from `settings.document`.
  - All three are exported for recomposition, render in light/dark/`auto`, and the
    image mosaic's last `media[0]!` cast was removed.

  `@postrun/js`:

  - `linkedinPollDurationLabel` + the `LinkedInPollDuration` type (derived from the
    contract) — the poll card's "time left" label.
  - OpenAPI spec resynced from the API (types + Zod validators regenerated).

### Patch Changes

- Updated dependencies
  - @postrun/js@2.5.0

## 2.4.0

### Minor Changes

- Add the TikTok post preview + publish panel (TikTok Content-Posting Required UX).

  `@postrun/react`:

  - `TikTokPostPreview` — a faithful, schema-driven render of how a post looks on
    TikTok (mobile layout): 9:16 card with the action rail over the video, a
    swipeable photo carousel (Embla) with bottom dots, the username/caption/music
    row, the commercial label ("Paid partnership" / "Promotional content") and the
    AIGC label ("Creator labeled as AI-generated") derived from the post settings,
    and `‑‑‑` counts (no fabricated metrics). The caption clamps to two lines with a
    "more"/"less" toggle and scrolls so the full to-be-posted content is always
    readable (Required UX §5a). Unmodified media — no watermark.
  - `TikTokPublishPanel` — the Required-UX confirmation surface: editable caption
    with the correct caps (video 2200 / photo 4000), audience selector with no
    default, creator-gated Comment/Duet/Stitch toggles, commercial disclosure, a
    video-only AIGC toggle, a processing notice, the consent declaration directly
    above the Post button, and a Post button whose click is the affirmative-consent
    gate (disabled until valid). Light/dark/`auto` theming.
  - Sub-components (`TikTokCaptionField`, `AudienceSelect`, `InteractionToggles`,
    `CommercialDisclosure`, `Declaration`) exported for recomposition.

  `@postrun/js`:

  - `TikTokPostVariant` type (the compose-time TikTok variant).
  - TikTok options model + helpers (`defaultTikTokOptions`, `audiencePrivacyOptions`,
    `interactionRows`, `commercialLabelNotice`, `tiktokSettings`, …) — the single
    source for TikTok's Required-UX rules, consumed by the React panel.

- Publish-validation issues now carry `platform` — the authoritative platform a
  readiness issue belongs to. Group or branch on it directly instead of re-deriving
  from `variant_index` (the variant order is canonical, not your channel order, so
  that index does not track your selection). The `display_error` for count/content
  issues is now platform-aware ("Your TikTok post needs exactly 1 image — you
  attached 0").

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @postrun/js@2.4.0

## 2.3.0

### Minor Changes

- Post-validation issues now carry the required, customer-facing `display_error`
  string (the Plaid `display_message` model) — a short, friendly, render-this line
  for each readiness issue, alongside the developer-grade `message`. Duration limits
  read as human time (e.g. "59 minutes 20 seconds"), not raw seconds.

  Also surfaces the TikTok creator-info hook (`useTikTokCreatorInfo`) + `tiktokPrivacyLabel`
  helper, and removes the long-dropped `kind` / `content_type` overrides from
  `MediaUploadOptions` — the API auto-detects both from the uploaded bytes, so these
  were already ignored. Omit them; nothing else changes.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.3.0

## 2.2.1

### Patch Changes

- Fix: long-transcoding videos were marked `failed` and silently dropped from posts.

  `useMediaUpload`'s status poll had a 5-minute ceiling (`pollUntilSettled`). A large
  or long video whose server-side transcode ran past 5 minutes hit the timeout, and
  the client flipped the item to `failed` even though the asset later reached `ready`
  on the server. A `failed` item is excluded from `ready`, so the (actually-ready)
  video never made it into the post — collapsing it to a no-media post downstream.

  The poll ceiling is now 30 minutes (`MEDIA_POLL_TIMEOUT_MS`), a generous backstop
  for real transcodes; assets still normally settle in seconds-to-minutes.

  - @postrun/js@2.2.1

## 2.2.0

### Minor Changes

- Add TikTok creator-info support for the composer's publish-options UI.

  TikTok's Content Posting policy requires the publishing UI to render the creator's
  nickname + avatar, a privacy dropdown (options from `creator_info`, with no
  default), and Comment/Duet/Stitch toggles per the account's flags. This release
  exposes that data in a best-DX shape.

  - **`@postrun/js`**: the generated `tiktokCreatorInfo` SDK function for
    `GET /connections/{id}/tiktok/creator-info`, plus a `TikTokCreatorInfo` resource
    type. The shape is `{ creator: { nickname, username, avatar_url }, privacy_options:
TikTokPrivacyLevel[], interaction: { comment, duet, stitch }, max_video_duration_sec }`
    — `privacy_options` is a typed subset of the closed `TikTokPrivacyLevel` union (now
    exported), and `interaction` flags are POSITIVE ("allowed", the inverse of TikTok's
    `*_disabled`) so a UI reads `if (interaction.comment) …`. Adds the pure
    `tiktokPrivacyLabel(value)` helper (Everyone / Friends / Followers / Only you) so the
    presentation lives in the SDK, not on the wire.
  - **`@postrun/react`**: `useTikTokCreatorInfo(connectionId)` — a query hook that
    fetches a TikTok connection's live creator info in the shape above. Disabled when
    `connectionId` is `null`. Exports `tiktokKeys` for cache control.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.2.0

## 2.1.0

### Minor Changes

- Surface the publish-now outcome as first-class fields so it can't be ignored.

  - **Spec regen** picks up the additive `x_access_not_permitted` error code (X 402 — app not permitted / lacks required X API access or credits). It joins the generated `ErrorCode` union; no shapes changed, nothing breaks.
  - **`useCreatePost`** now exposes the derived publish outcome: `status` (the rollup), `isPublished` (`true` only when `status === 'published'`), and `failedVariants` (the variants that failed, each with its typed `error`). `create` still resolves the full `Post` and never throws on a partial/failed publish (a throw would discard the platforms that did publish). **Success = `status === 'published'`** — `partially_published` and `failed` are NOT success.
  - **`@postrun/js`** adds the pure helpers `isPublished(post)` / `failedVariants(post)` and the `PostVariant` / `PostVariantError` types, so a direct (non-React) caller shares the same outcome projection.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.1.0

## 2.0.0

### Major Changes

- Connection delete is now **unconditional** — disconnecting an account is one-click and never blocked by existing posts (the industry norm). Published posts keep their history; a scheduled post that loses its account fails _at publish time_ with a typed reason. This regenerates the SDK to the new API contract:

  - **`connection_id` is now nullable** (`string | null`) on the post-variant resource and on the `post.completed` / `post.failed` webhook variant summaries — a variant whose connected account was removed reads `null` (its `result`/`permalink` history is preserved). **Breaking:** handle the null where you read a variant's `connection_id`.
  - **Error codes changed (breaking for exhaustive switches):** `connection_in_use` is **removed** (deleting a connection no longer 409s on referencing posts), and `connection_removed` + `variant_unparseable` are **added** — a variant whose connection was removed, or whose stored settings no longer parse, surfaces as a typed publish/readiness failure rather than silently vanishing.

  `useConnect` / `useDisconnect` and the rest of the React surface are unchanged.

### Patch Changes

- Updated dependencies
  - @postrun/js@2.0.0

## 1.3.0

### Minor Changes

- Post validation: the SDK builds, the server decides.

  - `buildCreatePost` / `derivePostType` are now TOTAL — they never throw for a media/`post_type` combination. Validity (which media pair with which placement, document support, count limits, empty media) is the SERVER's job, returned as typed issues by the new `POST /v1/posts/validate`. `derivePostType` is best-effort SUGAR for a default placement; the only retained `ComposeError` guards are genuine usage errors (an unresolvable connection, a build with zero channels). An in-progress composition can always be built to validate.
  - New `useValidatePost(profileId)` (`@postrun/react`) — builds the same best-effort variant set and calls `/posts/validate`, returning `{ validate, publishable, issues, isPending, error, isReady, connectedChannels }`. It is a READ (no cache invalidation); `validate` is a stable callback and the hook never debounces internally (let the caller debounce for live-as-you-type).
  - New type aliases (`@postrun/js`, re-exported from `@postrun/react`): `PostValidation`, `ValidationIssue`, `ValidatePostInput` — derived from the regenerated client.

### Patch Changes

- Updated dependencies
  - @postrun/js@1.3.0

## 1.2.0

### Minor Changes

- `useConnect` / `<Connect>` gain an **`onSuccess()`** callback that fires whenever the connect succeeds — `active` OR `connected_pending` — so hosts can "close the dialog + let the auto-refetched list show the result" in one place, instead of watching `state.phase` for the pending case. `onConnected(connection)` still fires (only) on `active` when you need the bound connection.

### Patch Changes

- @postrun/js@1.2.0

## 1.1.0

### Minor Changes

- `useConnect` DX improvements (all additive):

  - **Auto-refetch:** a successful connect now invalidates your `useConnections` list, so the new account appears with no manual refetch.
  - **Callbacks:** `onError(reason)` and `onCancelled()` join `onConnected` — react to outcomes without reading `state.phase`.
  - **`prepare()` + `prepareOnMount`:** for a MULTI-platform picker, set `prepareOnMount: false` and call `prepare()` on the button's `onPointerEnter`/`onFocus` so only the platform the user is about to click mints a session (not all of them on mount). Default stays `true`, so a dedicated "Connect X" button is unchanged. `<Connect>` threads all of these.
  - **New `prepare_failed` reason** in `ConnectErrorReason`: a session-mint failure (before the OAuth popup opens) is now distinct from a Nango grant `auth_failed`, and a 2xx connect with no body surfaces this typed error instead of silently hanging.

### Patch Changes

- @postrun/js@1.1.0

## 1.0.0

### Major Changes

- Embedded one-click connect. `useConnect` now runs the OAuth flow IN-APP via a Nango popup — no redirect to the hosted page, no second click — and exposes an in-app account picker for multi-account platforms (Meta Ads, Facebook Pages).

  **Breaking change to `useConnect`.** The old surface (`useConnect()` returning a mutation whose `mutate({ profileId, platform })` redirected the browser to the hosted page) is replaced by `useConnect({ profileId, platform, onConnected })` returning `{ state, start, select, reset }`:

  - `start()` opens the OAuth popup **in-page** — call it directly in your button's `onClick` (it's gesture-safe: the session is pre-minted, so `nango.auth()` fires synchronously inside the click).
  - `state.phase` walks `preparing → idle → connecting → picking → active | connected_pending | cancelled | error`. On `picking`, `state.accounts` are the discoverable accounts to render your own picker, activated via `select(externalAccountId)`. `connected_pending` is a terminal success (the grant landed; refetch your list).
  - `onConnected(connection)` fires once a connection is fully ACTIVE.
  - The hosted `/connect` page remains as a no-SDK fallback (link to `hosted_connect_url`).

  New **`<Connect>`** headless render-prop component over the hook:

  ```tsx
  <Connect profileId={id} platform="x" onConnected={onConnected}>
    {({ state, start, select }) => /* your button + picker */}
  </Connect>
  ```

  `@postrun/js`: the connect-session response now carries `connect_session_token`, `provider_config_key`, and `nango_host` — the fields the SDK needs to drive `nango.auth()` in-page.

- Consolidate media uploads into ONE hook. `useMediaUpload` now handles a single file OR many — the separate `useMediaUploads` hook (and its `UseMediaUploadsResult` / `UseMediaUploadsOptions` types) is removed.

  **Breaking change to `useMediaUpload`.** The old single-file surface (`upload(file)` + top-level `status`/`progress`/`media`/`error` + `cancel()`) is gone. The hook now returns `{ items, ready, isUploading, add, remove, reset }`:

  - `add(files, options)` accepts one `File`, a `FileList`, or a `File[]`, and returns a promise resolving to the settled (`ready`|`failed`) resources for that batch, in add-order, excluding any item removed/aborted mid-flight. Single-file usage: `const [asset] = await add(file, opts)` (or read `ready[0]`). The reactive `items` still update live for UI.
  - Each file gets its own `MediaUploadItem` slot (`status`/`progress`/`media`/`error`); `progress` is the 0–1 client-side byte bar, `media.progress.{stage,percent}` is the live server pipeline bar.
  - Uploads run through ONE shared `p-limit` gate (`concurrency`, default 3, set via `useMediaUpload({ concurrency })`) — global across `add` calls. Transient PUT failures retry via `p-retry` (4xx short-circuited). `remove(id)` aborts + drops one file; `reset()` aborts all + clears.

  `@postrun/react` is a major bump because the previously-published single-file shape is removed.

  `kind` and `content_type` are now PURE OPTIONAL OVERRIDES. The API auto-detects both from the uploaded bytes (magic-number sniff), so a minimal upload is `add(file, { profileId })` — no MIME on the `File` required. The hook no longer infers kind client-side or throws when `file.type` is empty; pass `contentType` only to override (e.g. a legacy Office binary the server sniff can't disambiguate).

  Surface live processing progress: `MediaResource` now carries `progress: { stage, percent }` (regenerated from the API spec), ticked live on each poll so a UI can show the server-side pipeline stage (`queued → analyzing → transcoding → done`) alongside the client-side byte-upload bar.

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @postrun/js@1.0.0

## 0.2.0

### Minor Changes

- c7ab560: Composer enablement + the changes since 0.1.0:

  - `useConnections(profileId, { kind, status })` — filter a profile's connections by kind (`posting`/`ads`) or lifecycle status, so a composer can fetch social-only accounts. Adds `ListConnectionsQuery` / `ConnectionKind` / `ConnectionStatus` / `ConnectionsFilter`.
  - `useMediaList` + `useMediaInfinite` (full filters + pagination); `mediaKeys` list/infinite; list-cache invalidation on media mutations.
  - Named `Metadata` + `MetadataFilter` type aliases.
  - TikTok compose handler (`video`/`single_image`/`carousel`); `buildVariants` made auto-exhaustive over the platform registry.
  - Fix: `useConnect` now reads the renamed `hosted_connect_url`; `MediaKind` re-derived as non-null.

### Patch Changes

- Updated dependencies [c7ab560]
  - @postrun/js@0.2.0

## 0.1.0

### Minor Changes

- First public release.

  - `@postrun/js` — typed SDK (Hey API), runtime Zod validators (`@postrun/js/schemas`), throw-based typed errors (`PostrunError` with a closed `code` union, `request_id`, `fieldErrors`), and the server-only token mint (`@postrun/js/server`).
  - `@postrun/react` — `<PostrunProvider>` + hooks for profiles, connections (hosted OAuth), media upload, and posts — including live status polling (`usePost`/`useCalendar`) and append-style pagination (`usePostsInfinite`/`useProfilesInfinite`).

### Patch Changes

- Updated dependencies
  - @postrun/js@0.1.0
