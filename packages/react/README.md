# @postrun/react

React provider and hooks for the [Postrun API](https://postrun.ai).

Wrap your app once. Then read and write any endpoint with the query and
mutation builders generated from the API spec, and reach for a hook only where
it adds behaviour: the one-click OAuth connect flow, the media upload pipeline,
live status polling, load-more pagination, and comment cache updates.

```tsx
import { PostrunProvider } from '@postrun/react';

function App() {
  return (
    <PostrunProvider
      getToken={() =>
        fetch('/api/postrun-token')
          .then((r) => r.json())
          .then((t) => t.token)
      }
    >
      {/* your app */}
    </PostrunProvider>
  );
}
```

Your backend mints a short-lived, scoped token from your secret key; the provider
calls `getToken` to supply it. The secret key never touches the browser.

## Read and write any endpoint

Every API operation has generated builders, re-exported from this package:

| Builder | For |
| --- | --- |
| `postsListOptions(...)`, `postsGetOptions(...)`, … | `useQuery` options (key + fetch) |
| `postsListInfiniteOptions(...)`, … | `useInfiniteQuery` options for list endpoints |
| `postsDeleteMutation(...)`, … | `useMutation` options |
| `postsListQueryKey(...)`, `postsGetQueryKey(...)`, … | the cache key, to invalidate or update |

Each one takes the same `{ client, path, query, body }` as the SDK function of
the same name, and is typed from the spec. `usePostrunQuery` and
`usePostrunMutation` hand your factory the provider's client and use its private
`QueryClient`, so auth and caching work with no `QueryClientProvider`:

```tsx
import {
  connectionsListByProfileOptions,
  postsDeleteMutation,
  postsListQueryKey,
  usePostrun,
  usePostrunMutation,
  usePostrunQuery,
} from '@postrun/react';

function Accounts({ profileId }: { profileId: string }) {
  const connections = usePostrunQuery((client) => ({
    ...connectionsListByProfileOptions({ client, path: { id: profileId } }),
    enabled: Boolean(profileId),
  }));
  return <ul>{connections.data?.data.map((c) => <li key={c.id}>{c.username}</li>)}</ul>;
}

function DeleteDraft({ postId }: { postId: string }) {
  const { queryClient } = usePostrun();
  const remove = usePostrunMutation((client) => ({
    ...postsDeleteMutation({ client }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: postsListQueryKey({ client }) }),
  }));
  return <button onClick={() => remove.mutate({ path: { id: postId } })}>Delete</button>;
}
```

Every key carries its spec tag, so one call refreshes a whole resource:
`queryClient.invalidateQueries({ queryKey: [{ tags: ['Posts'] }] })` refetches
every cached post list and post. The tags are `Profiles`, `Connections`,
`Posts`, `Comments`, `Media`, `Analytics` and the rest of the spec's tags.

For a "Load more" list of any offset-paginated endpoint, pass its
`*InfiniteOptions` to `useInfiniteList`, which returns
`{ items, loadMore, hasMore, isLoading, isLoadingMore, total }`. Filters go in
`query`; the page size (default 20) is the second argument and stays out of the
cache key, so `logsListInfiniteQueryKey({ client })` addresses this list:

```tsx
const { client } = usePostrun();
const logs = useInfiniteList(logsListInfiniteOptions({ client }), { pageSize: 50 });
```

## Hooks

Use these where they add behaviour the builders cannot. Every other read and
write is a builder above.

| Hook | What it adds |
| --- | --- |
| `useConnect` · `useReconnect` · `Connect` | The embedded OAuth popup and account picker, as a state machine ([below](#one-click-connect)) |
| `useSelectAccount` · `useDisconnect` | Refetch every connection list after the write |
| `useMediaUpload` | Create → resumable upload → poll until ready, many files at once; `onCreated` hands you the id before the bytes finish |
| `useMedia` | Polls while the asset is uploading or processing |
| `useUpdateMedia` · `useDeleteMedia` | Update or drop the cached asset and refetch the lists |
| `usePost` · `useCalendar` | Poll while a post is scheduled or publishing, and stop once it settles |
| `usePostsInfinite` | Load-more posts that stay live: they refetch when a post moves or a scheduled one is due |
| `useProfilesInfinite` · `useMediaInfinite` | Load-more profiles or media |
| `useCreatePost` · `useValidatePost` | Build the variants from `{ content, channels }` and the profile's connections; read the publish outcome or the validation verdict |
| `useUpdatePost` · `useDeletePost` | Update or drop the cached post and refetch the lists |
| `useEditPostVariant` · `useUnpublishPostVariant` | Change or delete a published variant on its platform; a retry reuses the `Idempotency-Key` |
| `useComments` | Load-more comments by cursor on a published Facebook Page, Instagram or YouTube post |
| `useCreateComment` · `useUpdateComment` · `useDeleteComment` | Put the result into the cached comment lists and reply counts; a retry reuses the `Idempotency-Key` |
| `useWithdrawCommentWrite` · `useCreateApprovalLink` | Retry-safe writes for YouTube changes that wait for the channel owner |
| `useCreateProfile` · `useUpdateProfile` · `useDeleteProfile` | Refetch the profile lists after the write |

Composite, opinionated UI (a post composer, a calendar grid) is **deliberately
not shipped**. That's your product and your taste. Build it from the builders
and hooks above.

## One-click connect

Connect a platform from **your own button**, in your own app — no redirect, no
second click. `<Connect>` runs the OAuth popup in-page and, for multi-account
platforms (Facebook Pages), hands you the discoverable accounts to draw
your own picker. It's headless: you render every pixel.

```tsx
import { Connect } from '@postrun/react';

function ConnectX({
  profileId,
  onConnected,
}: {
  profileId: string;
  onConnected: () => void; // e.g. refetch your connections list
}) {
  return (
    <Connect profileId={profileId} platform="x" onConnected={onConnected}>
      {({ state, start, select, reset }) => {
        if (state.phase === 'picking') {
          return (
            <ul>
              {state.accounts.map((a) => (
                <li key={a.external_account_id}>
                  <button onClick={() => select(a.external_account_id)}>
                    {a.name ?? a.external_account_id}
                  </button>
                </li>
              ))}
            </ul>
          );
        }
        if (state.phase === 'error') {
          return <button onClick={reset}>Try again</button>;
        }
        return (
          // `start` MUST be called directly in the click — it opens the popup
          // synchronously, so the browser keeps it inside the user gesture.
          <button onClick={start} disabled={state.phase !== 'idle'}>
            {state.phase === 'active' ? 'Connected ✓' : 'Connect X'}
          </button>
        );
      }}
    </Connect>
  );
}
```

Prefer wiring it yourself? `useConnect({ profileId, platform, onConnected })`
returns the same `{ state, start, prepare, select, reset }` — `<Connect>` is just
a thin render-prop wrapper over it. On mount it creates a connect link
(`POST /v1/profiles/{id}/connect`) and starts its sign-in session
(`POST /v1/links/{id}/connect/sessions`) with your frontend token, so the
session is held before the click. The hosted connect page remains available as
a no-SDK fallback: send your user to the link's `url`.

`onError(reason)` gets a `ConnectErrorReason`:

| Reason | What happened |
| --- | --- |
| `prepare_failed` | The link or its sign-in session could not be created. Retry with `reset()`. |
| `link_full` | The link already connected 10 new accounts on this platform, the most one link can. `reset()` makes a new link. |
| `link_used` | A reconnect link already reconnected its connection, or a sign-in on this platform is still being saved. `reset()` makes a new link. |
| `link_revoked` | The link was revoked. `reset()` makes a new link. |
| `link_invalid` | The API knows no such link. |
| `auth_failed` | The platform sign-in failed. |
| `connection_not_found` | The connection the sign-in made could not be read back. |
| `select_failed` | Choosing the account failed. |
| `nothing_to_connect` | The sign-in reaches no Page, channel or account that isn't connected already, or none at all. Show "No new Pages, channels or accounts to connect for this login." The half-made connection is deleted, so nothing is left to finish. |
| `reauth_required` | Your user left out a permission the platform needs. Ask them to connect again. |
| `account_not_available` | A reconnect authorized a different platform account. |

A popup the browser blocked ends in `cancelled`, like a closed one: the next
click tries again.

A successful connect auto-refetches every `connectionsListByProfileOptions` query, so the new account
shows up with no manual refetch. Prefer callbacks to reading `state.phase`? Use
`onSuccess()` (fires on success — `active` **or** `connected_pending`, ideal for
"close the dialog"), `onConnected(connection)` (only `active`, hands you the bound
connection), `onError(reason)`, and `onCancelled()`. While `state.phase` is
`connecting`, show a Cancel wired to `reset()`: it ends the attempt and fires no
callback.

**Multi-platform picker?** A link is created and its session started on mount, which is ideal
for a dedicated button but would make one per platform in a "pick a network" list.
Set `prepareOnMount={false}` and call `prepare()` on the button's intent
(`onPointerEnter`/`onFocus`) so only the platform the user is about to click gets one:

```tsx
<Connect profileId={id} platform="facebook_page" prepareOnMount={false} onConnected={refetch}>
  {({ state, start, prepare, select }) =>
    state.phase === 'picking' ? (
      <Picker accounts={state.accounts} onPick={select} />
    ) : (
      <button onPointerEnter={prepare} onFocus={prepare} onClick={start}>
        Connect Facebook
      </button>
    )
  }
</Connect>
```

## Ask the YouTube channel owner

YouTube asks the channel owner to approve each video upload and each comment
change before it happens. A waiting video has `status` `approval_required`. A
comment create, edit or delete on a YouTube video returns a comment write
(`object` `comment_write`, `status` `approval_required`) instead of the comment,
so `useCreateComment`, `useUpdateComment` and `useDeleteComment` leave the
comment list as it is until the owner approves and YouTube makes the change.

`useCreateApprovalLink` creates an approval link for the items. Give its `url`
to the owner, who signs in with Google as the channel and approves or rejects
them:

```tsx
import {
  approvalLinksListItemsOptions,
  useCreateApprovalLink,
  usePostrunQuery,
} from '@postrun/react';

function AskOwner({ connectionId }: { connectionId: string }) {
  const items = usePostrunQuery((client) =>
    approvalLinksListItemsOptions({ client, query: { connection_id: connectionId } }),
  );
  const link = useCreateApprovalLink();
  const ids = items.data?.data.map(({ id }) => id) ?? [];

  return (
    <>
      <button
        onClick={() => link.mutate({ item_ids: ids })}
        disabled={ids.length === 0 || link.isPending}
      >
        Get a link for the channel owner
      </button>
      {link.data && <input readOnly value={link.data.url} />}
      {link.error && <p>{link.error.message}</p>}
    </>
  );
}
```

All items of one link must be on the same YouTube connection, 50 at most. The
link does not expire. Items the owner has not answered keep waiting in
`approvalLinksListItemsOptions`.

## Post previews

Show how a post will look on each network before it publishes, rendered from
the same variant you send to `useCreatePost`:

| Component | Network |
| --- | --- |
| `XPostPreview` | X (built on `react-tweet`, so your bundler must load its CSS modules; Next.js and Vite do) |
| `LinkedInPostPreview` | LinkedIn |
| `InstagramPostPreview` · `ReelPreview` | Instagram feed · Reels |
| `TikTokPostPreview` | TikTok (always dark; takes `creatorInfo` from `tiktokCreatorInfoOptions`) |
| `TikTokPublishPanel` | TikTok's required pre-publish panel (caption, audience, disclosures) |

```tsx
import { XPostPreview, useMediaUpload } from '@postrun/react';

const { ready } = useMediaUpload();

<XPostPreview
  variant={variant}            // a draft you're composing, or a post you fetched
  connection={connection}      // from connectionsListByProfileOptions; supplies name, @handle, avatar
  media={ready}                // drafts only: fetched posts carry their media inline
  theme={isDark ? 'dark' : 'light'}
/>;
```

- **Media** comes from the Postrun media API. A preview shows the exact
  rendition each network will receive, with a "Processing media…" tile until it
  is ready. Local files are not previewed.
- **Theme**: `auto` (the default) follows the **OS** color scheme, not your app.
  If your app has its own light/dark toggle, pass `theme` explicitly.
- `MediaResource` is exported here for typing the `media` prop.

### Compose your own

Every preview is built from parts you can reorder, drop, or replace. Render the
network's `Root` with the same props as the preview, then any parts you want:

```tsx
import {
  LinkedInPreviewRoot,
  LinkedInPreviewHeader,
  LinkedInPreviewContent,
  LinkedInPreviewActions,
  useLinkedInPreview,
} from '@postrun/react';

function MyBody() {
  const { variant } = useLinkedInPreview(); // the same data our parts read
  return <MyEditor value={variant.body} />;
}

<LinkedInPreviewRoot variant={variant} connection={connection} media={ready}>
  <LinkedInPreviewHeader />
  <MyBody />
  <LinkedInPreviewContent />
  <LinkedInPreviewActions />
</LinkedInPreviewRoot>;
```

| Network | Root | Parts | Data hook |
| --- | --- | --- | --- |
| X | `XPreviewRoot` | `Header` · `Body` · `Content` · `Actions` (prefixed `XPreview…`) | `useXPreview()` |
| LinkedIn | `LinkedInPreviewRoot` | `Header` · `Body` · `Content` · `Actions` | `useLinkedInPreview()` |
| Instagram | `InstagramPreviewRoot` | `Header` · `Content` · `Actions` · `Body` | `useInstagramPreview()` |
| TikTok | `TikTokPreviewRoot` | `Content` · `Body` · `Actions` | `useTikTokPreview()` |

`Body` is the post text, `Content` is what sits with it (media, poll, article,
quoted post), and `Actions` is the static engagement row. A part throws if it is
rendered outside its `Root`. The Instagram `Root` renders the feed card; a single
video is a reel, so use `<ReelPreview>` for it (`<InstagramPostPreview>` switches
for you). TikTok's `Body` and `Actions` sit on top of the video, so a replacement
positions itself.

## License

[Apache-2.0](../../LICENSE) — use it freely in your product, with an explicit
patent grant. "Postrun" is a trademark (see [NOTICE](../../NOTICE)).
