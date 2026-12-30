# @postrun/react

React provider and hooks for the [Postrun API](https://postrun.ai).

```bash
npm install @postrun/react @tanstack/react-query
```

It needs `@tanstack/react-query` 5.80 or later, and uses the copy your app already has.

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
  postsUpdateMutation,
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

function PublishAgain({ postId, variantId }: { postId: string; variantId: string }) {
  const update = usePostrunMutation((client) => postsUpdateMutation({ client }));
  return (
    <button
      disabled={update.isPending}
      onClick={() =>
        update.mutate({
          path: { id: postId },
          body: { variants: [{ id: variantId, publish: 'now' }] },
        })
      }
    >
      Publish again
    </button>
  );
}
```

To add a callback such as `select`, `refetchInterval` or `onSuccess`, give `client`
its type. TypeScript then knows the callback's parameters:

```tsx
import type { PostrunClient } from '@postrun/js';

const total = usePostrunQuery((client: PostrunClient) => ({
  ...postsListOptions({ client }),
  select: (posts) => posts.total,
}));
```

`usePostrunMutation` does three more things for every write:

- **Safe retries.** Calling `mutate` again with the same input after a try that got no
  final answer sends the same `Idempotency-Key`, so a lost response does not publish a
  post twice. This also holds after a dialog closed and opened, until the page reloads or
  `PostrunProvider` unmounts, so keep the provider outside the dialog. A double click
  sends one request. To post the same thing again on purpose after such a try, pass a
  key of your own, made once for that post, in the input of `mutate`:
  `headers: { 'Idempotency-Key': key }`. `headers` given to `postsCreateMutation` are
  not sent.
- **No writes by themselves.** Offline, a write fails at once with a `PostrunNetworkError`.
  It is never sent later or again by itself, also when your own `queryClient` retries
  mutations.
- **Fresh reads.** The cached reads that the write can change are refetched: after
  a post write, every cached post and post list. `isPending` ends once the reads on
  screen are fresh, so the page never shows the old data again. The generated `meta`
  says which reads those are, so spread it when you set your own:
  `meta: { ...postsUpdateMutation({ client }).meta, toast: 'Saved' }`.

Reads older than 30 seconds are also refetched when your user comes back to the tab
or back online, as TanStack Query does by default.

To share your app's own `QueryClient`, pass it to the provider as `queryClient`:

- Use one `QueryClient` per token. The cache keys do not contain the token, so two
  tokens on one client would show each other's data.
- Your client keeps its own `retry`. To show a refused request at once, as ours does,
  set `retry: (failures, error) => failures < 3 && !(error instanceof PostrunError && error.status >= 400 && error.status < 500)`
  in its `defaultOptions.queries`, with `PostrunError` from `@postrun/js`.

Every key carries a tag, so one call refreshes a whole resource yourself:
`queryClient.invalidateQueries({ queryKey: [{ tags: ['Posts'] }] })`. The tags are
`Profiles`, `Connections`, `Posts`, `Comments`, `Comment writes`, `Media`, `Analytics` and the rest
of the spec's tags.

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
| `useMediaUpload` | Create → resumable upload → poll until ready, many files at once; `onCreated` hands you the id before the bytes finish |
| `useMedia` | Polls while the asset is uploading or processing |
| `usePost` · `useCalendar` | Check every 5 seconds while a variant goes out and from the moment a scheduled post is due, and once a minute while one waits for approval, is `held` or is `unconfirmed`. Stop when the API refuses the read |
| `usePostsInfinite` | Load-more posts that check as often, and refetch when a variant moves |
| `useComments` | Load-more comments by cursor on a published Facebook Page, Instagram or YouTube post |
| `useCreateComment` · `useUpdateComment` · `useDeleteComment` | Put the result into the cached comment lists and reply counts; a retry reuses the `Idempotency-Key` |

Composite, opinionated UI (a post composer, a calendar grid) is **deliberately
not shipped**. That's your product and your taste. Build it from the builders
and hooks above.

## Show whether a post was published

`postsCreateMutation` answers before the networks do, with the variants still
`publishing`, so `create.data` never shows a failure. Give the new post's ID to
`usePost`, which reads the post until every variant is done:

```tsx
import type { CreatePostBody } from '@postrun/js';
import { postsCreateMutation, usePost, usePostrunMutation } from '@postrun/react';

function PublishNow({ body }: { body: CreatePostBody }) {
  const create = usePostrunMutation((client) => postsCreateMutation({ client }));
  const saved = usePost(create.data?.id ?? '');
  const post = saved.data ?? create.data;

  return (
    <>
      <button disabled={create.isPending} onClick={() => create.mutate({ body })}>
        Publish
      </button>
      {post?.variants.map(({ id, platform, status, error }) => (
        <p key={id}>
          {platform}: {error?.display_error ?? status}
        </p>
      ))}
    </>
  );
}
```

`create.reset()` stops the reads, and a second `mutate` follows the new post.

## Check a post while your user writes it

`postsValidateOptions` is a query, so its verdict belongs to exactly the body it
checked. Key it on the body as it is now, and send it once typing pauses:

```tsx
import { keepPreviousData } from '@tanstack/react-query';

const check = usePostrunQuery((client) => ({
  ...postsValidateOptions({ client, body }),
  enabled: body === settledBody, // your debounced copy of `body`
  placeholderData: keepPreviousData,
}));

const canPublish = !check.isPlaceholderData && check.data?.publishable === true;
```

`check.data.issues` holds the problems to show. `parseFieldPath` from
`@postrun/js` splits an issue's `field` into its variant and setting. Pass `check`
to `TikTokPublishPanel` as `validation`.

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

`approvalLinksCreateMutation` creates an approval link for the items. Give its `url`
to the owner, who signs in with Google as the channel and approves or rejects
them:

```tsx
import {
  approvalLinksCreateMutation,
  approvalLinksListItemsOptions,
  usePostrunMutation,
  usePostrunQuery,
} from '@postrun/react';

function AskOwner({ connectionId }: { connectionId: string }) {
  const items = usePostrunQuery((client) =>
    approvalLinksListItemsOptions({ client, query: { connection_id: connectionId } }),
  );
  const link = usePostrunMutation((client) => approvalLinksCreateMutation({ client }));
  const ids = items.data?.data.map(({ id }) => id) ?? [];

  return (
    <>
      <button
        onClick={() => link.mutate({ body: { item_ids: ids } })}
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
the same variant you send to `postsCreate`:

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
- The `media` prop takes the `Media` type of `@postrun/js`.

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
