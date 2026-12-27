---
"@postrun/js": minor
"@postrun/react": minor
---

Read and write with the generated TanStack Query builders; the hooks that only wrapped one are gone.

- `@postrun/js`: every generated query key now carries its operation's spec tag (`tags: ['Posts']`, `['Comments']`, …). `queryClient.invalidateQueries({ queryKey: [{ tags: ['Posts'] }] })` refreshes every cached post list and post.
- `@postrun/react`: these hooks are removed. Use the generated builder with `usePostrunQuery`:

  | Removed | Use |
  | --- | --- |
  | `useProfiles(query)` | `usePostrunQuery((client) => profilesListOptions({ client, query }))` |
  | `useProfile(id)` | `profilesGetOptions({ client, path: { id } })`, with `enabled: Boolean(id)` |
  | `useConnections(profileId, filter)` | `connectionsListByProfileOptions({ client, path: { id: profileId }, query: filter })`, with `enabled: Boolean(profileId)` |
  | `useConnection(id)` | `connectionsGetOptions({ client, path: { id } })`, with `enabled: Boolean(id)` |
  | `useDiscoverableAccounts(id)` | `connectionsListAccountsOptions({ client, path: { id } })`, with `enabled: Boolean(id)` |
  | `usePosts(query)` | `postsListOptions({ client, query })` |
  | `useMediaList(query)` | `mediaListOptions({ client, query })` |
  | `useCommentWrites(target, query)` | `postsListCommentWritesOptions({ client, path: { id: postId, variant_id: variantId }, query })` |
  | `useCommentWrite(target, writeId)` | `postsGetCommentWriteOptions({ client, path: { id: postId, variant_id: variantId, write_id: writeId } })`, with `enabled: Boolean(writeId)` |
  | `useApprovalItems(query)` | `approvalLinksListItemsOptions({ client, query })` |
  | `useTikTokCreatorInfo(connectionId)` | `tiktokCreatorInfoOptions({ client, path: { id: connectionId } })`, with `enabled: connectionId !== null` |

- `@postrun/react`: `postKeys`, `mediaKeys` and `commentKeys` are removed. The hooks cache under the generated keys:

  | Removed | Use |
  | --- | --- |
  | `postKeys.all` | `[{ tags: ['Posts'] }]` |
  | `postKeys.lists()` | `postsListQueryKey({ client })` (also matches load-more lists) |
  | `postKeys.list(query)` | `postsListQueryKey({ client, query })` |
  | `postKeys.infinite(filters)` | `postsListInfiniteQueryKey({ client, query: filters })` (whatever the page size) |
  | `postKeys.detail(id)` | `postsGetQueryKey({ client, path: { id } })` |
  | `mediaKeys.lists()` / `mediaKeys.detail(id)` | `mediaListQueryKey({ client })` / `mediaGetQueryKey({ client, path: { id } })` |
  | `useMediaInfinite` / `useProfilesInfinite` list | `mediaListInfiniteQueryKey({ client, query: filters })` / `profilesListInfiniteQueryKey({ client, query: filters })` |
  | `commentKeys.variant(target)` | `postsListCommentsInfiniteQueryKey({ client, path: { id: postId, variant_id: variantId } })` |

  `client` is `usePostrun().client`. A key needs it because it holds the client's base URL.
- `@postrun/react`: `useInfiniteList` takes a generated offset-paginated `*InfiniteOptions` and an optional page size instead of `{ queryKey, fetchPage, limit }`: `useInfiniteList(logsListInfiniteOptions({ client }), { pageSize: 50 })`. The page size defaults to 20 and is not part of the cache key.
- `@postrun/react`: the types `ConnectionsFilter` and `ApprovalItemsQuery` are removed; use the generated `ConnectionsListByProfileData['query']` and `ApprovalLinksListItemsData['query']`. `TikTokCreatorInfo` and `CommentsTarget` are still exported.
