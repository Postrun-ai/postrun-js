import {
  hashKey,
  type QueryClient,
  useMutation,
  useQuery,
} from '@tanstack/react-query';

import { useCallback } from 'react';

import {
  buildCreatePost,
  failedVariants as deriveFailedVariants,
  isPostPlatform,
  isPublished as derivePublished,
  postsCreate,
  postsDelete,
  postsEditVariant,
  postsGet,
  postsList,
  postsUnpublish,
  postsUpdate,
  postsValidate,
} from '@postrun/js';
import type {
  ComposePostInput,
  EditPostVariantInput,
  ListPostsQuery,
  Post,
  PostStatus,
  PostValidation,
  UpdatePostInput,
  ValidatePostInput,
  ValidationIssue,
} from '@postrun/js';

/**
 * The calendar/queue filter surface — a date window over `schedule_at`, a
 * status multi-select, a channel (`platform` or `connection_id`), a
 * `tag`, and the `sort`/`order`, scoped to an optional profile. Picked straight
 * from the generated `ListPostsQuery` contract (no hand-typed shapes), so it
 * can never drift from the API. Pagination still rides through via `usePosts`.
 */
export type CalendarFilters = Pick<
  ListPostsQuery,
  | 'profile_id'
  | 'scheduled_after'
  | 'scheduled_before'
  | 'status'
  | 'platform'
  | 'connection_id'
  | 'tag'
  | 'sort'
  | 'order'
>;

import { useConnections } from './connections';
import { usePostrun } from './context';
import { useInfiniteList } from './infinite-list';
import { postKeys } from './keys';
import { useLivePosts } from './live-posts';
import { useRequestKey } from './request-key';

/**
 * Statuses that are still moving on their own and warrant polling: `scheduled`
 * (fires at its time with no user action → must be caught transitioning) and
 * `publishing` (mid-flight by definition). Everything else is terminal and stops
 * the poll: `published` / `failed` (end states), `partially_published` (no
 * further automatic movement), and `draft` (only an explicit update — which
 * already invalidates lists — moves it). Modelling in-flight as the small set
 * means any future status defaults to "terminal/stop" — the safe, no-runaway
 * default.
 */
const IN_FLIGHT: ReadonlySet<PostStatus> = new Set([
  'scheduled',
  'publishing',
]);

const isLivePostStatus = (status: PostStatus): boolean =>
  IN_FLIGHT.has(status);

/** Per-hook live-poll control: live is on by default; `{ live: false }` opts out. */
export interface LiveOptions {
  /** Auto-poll while a post is in-flight (default `true`). Set `false` for one-shot. */
  live?: boolean;
}

/**
 * List posts — the calendar/queue data, filtered (profile_id / external_id /
 * metadata) and paginated. `data` is the typed `PostList` envelope, with each
 * post's derived status (draft / scheduled / publishing / published / failed).
 */
export function usePosts(query?: ListPostsQuery) {
  const { client, queryClient } = usePostrun();
  return useQuery(
    {
      queryKey: postKeys.list(query),
      queryFn: async () =>
        (await postsList({ client, query })).data,
    },
    queryClient,
  );
}

/**
 * List posts with append-style ("load more") pagination — the calendar/queue
 * feed. Returns `{ items, loadMore, hasMore, isLoading, isLoadingMore, total }`:
 * render `items`, call `loadMore()` (on a button or scroll end) while `hasMore`.
 * `pageSize` defaults to 20. Filters are the same as `usePosts` minus paging,
 * which the hook owns. Shares list-cache invalidation with the other post hooks,
 * so a create/update/delete refreshes it automatically.
 *
 * It is live by default: while a matching post is publishing, and from the
 * moment a scheduled one is due, it checks every 5s and refetches when a post
 * moves. A post joins or leaves a `status`-filtered list as its status changes.
 * It also refetches when the window regains focus. Pass `{ live: false }` to
 * opt out.
 */
export function usePostsInfinite(
  filters?: Omit<ListPostsQuery, 'limit' | 'offset'>,
  options?: { pageSize?: number } & LiveOptions,
) {
  const { client } = usePostrun();
  useLivePosts(filters, options?.live !== false);
  return useInfiniteList<Post>({
    queryKey: postKeys.infinite(filters),
    limit: options?.pageSize,
    fetchPage: async ({ limit, offset }) =>
      (await postsList({ client, query: { ...filters, limit, offset } })).data,
  });
}

/**
 * Calendar/queue view — list posts in a `schedule_at` date window, optionally
 * narrowed to a profile and to one or more derived statuses (e.g. only
 * `scheduled` + `failed`). Forwards the date-range + multi-status filters (and
 * any `limit`/`offset`) to the generated `postsList` and returns the same typed
 * `PostList` envelope. It shares the `postKeys.list(filters)` cache identity with
 * `usePosts` but owns its own self-terminating poll: while ANY post in the
 * window is in-flight it refetches (5s — a list is heavier than one detail), and
 * stops once every item is terminal (or the window is empty). `live` is a
 * separate option, never mixed into the API filter object; default-on, opt out
 * with `{ live: false }`.
 */
export function useCalendar(
  filters?: CalendarFilters & Pick<ListPostsQuery, 'limit' | 'offset'>,
  options?: LiveOptions,
) {
  const { client, queryClient } = usePostrun();
  return useQuery(
    {
      queryKey: postKeys.list(filters),
      queryFn: async () => (await postsList({ client, query: filters })).data,
      refetchInterval: (query) => {
        if (options?.live === false) return false;
        const posts = query.state.data?.data ?? [];
        return posts.some((post) => isLivePostStatus(post.status)) ? 5000 : false;
      },
    },
    queryClient,
  );
}

/**
 * Retrieve a single post by id (its variants, schedule, and derived status).
 * Auto-polls (2s) while the post is in-flight (`scheduled` / `publishing`) and
 * stops once it reaches a terminal status — so a scheduled post visibly
 * transitions with no manual refetch. `live` is on by default; pass
 * `{ live: false }` to force a one-shot.
 */
export function usePost(id: string, options?: LiveOptions) {
  const { client, queryClient } = usePostrun();
  return useQuery(
    {
      queryKey: postKeys.detail(id),
      queryFn: async () =>
        (await postsGet({ client, path: { id } })).data,
      enabled: Boolean(id),
      refetchInterval: (query) => {
        if (options?.live === false) return false;
        const status = query.state.data?.status;
        return status && isLivePostStatus(status) ? 2000 : false;
      },
    },
    queryClient,
  );
}

/**
 * Compose and create a post. Resolves the profile's connections, builds the full
 * variant set from `{ content, channels }` (per the `buildCreatePost` rules), and
 * sends it — the customer never assembles variants or passes a `connection_id`.
 * `connectedChannels` is the set of posting platforms this profile can reach.
 *
 * ## Reading the publish outcome (do NOT stop at "it returned")
 * On `publish: 'now'` the API returns the created post with a rollup `status` and
 * a per-variant `status` + typed `error`. A 201 does NOT mean every platform
 * published — one can silently fail while another succeeds. Surface the outcome
 * via the derived fields, never assume success from a resolved `create`:
 *
 * - **`status`** — the rollup (`published | partially_published | failed |
 *   draft | scheduled`), `undefined` until the first `create` resolves.
 * - **`isPublished`** — `true` ONLY when `status === 'published'`. This is the
 *   one "fully published" state; `partially_published` and `failed` are NOT
 *   success. Branch on this, not on the promise resolving.
 * - **`failedVariants`** — the variants that failed, each with its typed
 *   `error` (`{ code, message }`); `[]` when none. Render "X failed: <message>".
 *
 * `create` still resolves with the FULL `Post` (read everything if you need to),
 * and it NEVER throws on a failed/partial publish — a throw would discard the
 * platforms that DID publish. A transport error (network / 4xx) still surfaces
 * via `error` (and rejects `create`), exactly as before.
 */
export function useCreatePost(profileId: string) {
  const { client, queryClient } = usePostrun();
  const connections = useConnections(profileId);
  const connected = connections.data?.data ?? [];

  const mutation = useMutation(
    {
      mutationFn: async (input: Omit<ComposePostInput, 'profileId'>) =>
        (
          await postsCreate({
            client,
            body: buildCreatePost({ ...input, profileId }, connected),
          })
        ).data,
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: postKeys.lists() }),
    },
    queryClient,
  );

  const post = mutation.data;

  return {
    create: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
    data: post,
    reset: mutation.reset,
    // Derived publish outcome (see the JSDoc above) — `undefined`/`false`/`[]`
    // until the first create resolves; computed from the returned post only.
    status: post?.status,
    isPublished: post ? derivePublished(post) : false,
    failedVariants: post ? deriveFailedVariants(post) : [],
    // The profile's connections must load before `create` can resolve a channel;
    // gate on this so a call during loading isn't mislabeled "not connected".
    isReady: connections.isSuccess,
    connectedChannels: connected
      .map((connection) => connection.platform)
      .filter(isPostPlatform),
  };
}

/** What `validate` checks: the composition, and the write it is for (`publish`,
 * `now` by default; `schedule` needs the `schedule_at` it would publish at, and
 * lets an account that needs reconnecting through, since it can be reconnected
 * before the post is due). */
type ValidateInput = Pick<ComposePostInput, 'content' | 'channels'> &
  Pick<ValidatePostInput, 'publish' | 'schedule_at'>;

/** A `POST /v1/posts/validate` verdict, and whether it answers the composition
 * as it is now. Gate a publish only on a `current` one: an older verdict says
 * nothing about content edited since. */
export interface CheckedValidation {
  verdict: PostValidation;
  current: boolean;
}

/** Identifies a composition by value (key order ignored), so a host that rebuilds
 * the same input each render still matches the verdict it got. */
const compositionKey = (input: ValidateInput) => hashKey([input]);

/**
 * Validate a composed post WITHOUT saving or publishing it — the read-scoped
 * `POST /v1/posts/validate`. Builds the same best-effort variant set as
 * `useCreatePost` (via `buildCreatePost`), sends it, and relays the SERVER's
 * verdict: `publishable` (the single gate boolean) + `issues` (typed, per-variant
 * problems to render inline). The SDK makes NO validity judgment — the server is
 * the sole authority.
 *
 * It is a READ: no query-cache invalidation, no mutation handle. `validate` is a
 * stable callback (safe in deps); the caller debounces for live-as-you-type — the
 * hook never debounces internally. One call, no waterfall (connections are loaded
 * once by the shared `useConnections`).
 *
 * `validationFor(input)` hands back the latest verdict tied to the composition it
 * checked: `current` only while `input` equals what was validated, so an edit not
 * yet re-validated can never pass as checked (null before the first verdict).
 */
export function useValidatePost(profileId: string) {
  const { client, queryClient } = usePostrun();
  const connections = useConnections(profileId);
  const connected = connections.data?.data ?? [];

  // A mutation models the imperative, caller-triggered action (it is NOT a write
  // — no `onSuccess` invalidation runs). `data` holds the latest verdict.
  const mutation = useMutation(
    {
      mutationFn: async (input: ValidateInput) => {
        const { publish, schedule_at, ...composition } = input;
        const { variants } = buildCreatePost(
          { ...composition, profileId },
          connected,
        );
        const verdict = (
          await postsValidate({
            client,
            body: { profile_id: profileId, variants, publish, schedule_at },
          })
        ).data;
        return { verdict, checked: compositionKey(input) };
      },
    },
    queryClient,
  );

  // Stable across renders: `mutateAsync` is referentially stable in TanStack
  // Query v5, so this callback is too — safe to put in an effect's deps.
  const { mutateAsync } = mutation;
  const validate = useCallback(
    async (input: ValidateInput): Promise<PostValidation> =>
      (await mutateAsync(input)).verdict,
    [mutateAsync],
  );

  const latest = mutation.data;
  const validationFor = useCallback(
    (input: ValidateInput): CheckedValidation | null =>
      latest === undefined
        ? null
        : {
            verdict: latest.verdict,
            current: latest.checked === compositionKey(input),
          },
    [latest],
  );

  const issues: ValidationIssue[] = latest?.verdict.issues ?? [];

  return {
    validate,
    validationFor,
    // The server's verdict (undefined until the first call resolves).
    publishable: latest?.verdict.publishable,
    issues,
    isPending: mutation.isPending,
    error: mutation.error,
    // Connections must load before `validate` can resolve a channel.
    isReady: connections.isSuccess,
    connectedChannels: connected
      .map((connection) => connection.platform)
      .filter(isPostPlatform),
  };
}

/**
 * Update a post by id. Pass a light edit directly (`{ schedule_at }`,
 * `{ tags }`, …) or a rebuilt body from `buildUpdatePost(input, connections)`
 * for content edits (the API's PATCH replaces the variant set).
 */
export function useUpdatePost(postId: string) {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async (body: UpdatePostInput) =>
        (await postsUpdate({ client, path: { id: postId }, body })).data,
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: postKeys.lists() });
        queryClient.setQueryData(postKeys.detail(postId), result);
      },
    },
    queryClient,
  );
}

/** Shows the post a variant write returned. After a failure the post is read
 * again, because the platform may have applied a write whose response was lost. */
function variantWriteCallbacks(queryClient: QueryClient, postId: string) {
  const queryKey = postKeys.detail(postId);

  return {
    onSuccess: async (post: Post) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, post);
      void queryClient.invalidateQueries({ queryKey: postKeys.lists() });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  };
}

/**
 * Change a published variant of a post on its platform, such as a YouTube
 * video's title, description or visibility (`PATCH
 * /v1/posts/{id}/variants/{variant_id}`). Check `supported_actions` includes
 * `edit` first. A YouTube video that waits for the channel owner
 * (`approval_required` or `approval_rejected`) is changed in Postrun before it
 * goes out.
 *
 * Call `mutate` again with the same input to retry safely: a try that got no
 * final answer is retried with the same `Idempotency-Key`. On success the
 * returned post replaces the cached post and the lists refresh. On an error the
 * cached post is read again.
 */
export function useEditPostVariant(postId: string) {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (input: { variantId: string; body: EditPostVariantInput }) =>
        send([postId, input], async (key) => {
          const { data } = await postsEditVariant({
            client,
            path: { id: postId, variant_id: input.variantId },
            headers: { 'Idempotency-Key': key },
            body: input.body,
          });
          return data;
        }),
      ...variantWriteCallbacks(queryClient, postId),
    },
    queryClient,
  );
}

/**
 * Delete a published variant of a post from its platform, by variant id
 * (`POST /v1/posts/{id}/variants/{variant_id}/unpublish`). Postrun keeps the
 * post and the variant. Check `supported_actions` includes `unpublish` first.
 * Retries and the cached post work as in {@link useEditPostVariant}.
 */
export function useUnpublishPostVariant(postId: string) {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (variantId: string) =>
        send([postId, variantId], async (key) => {
          const { data } = await postsUnpublish({
            client,
            path: { id: postId, variant_id: variantId },
            headers: { 'Idempotency-Key': key },
          });
          return data;
        }),
      ...variantWriteCallbacks(queryClient, postId),
    },
    queryClient,
  );
}

/** Delete a post by id; on success the lists refresh and its detail is dropped. */
export function useDeletePost() {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async (id: string) =>
        (await postsDelete({ client, path: { id } })).data,
      onSuccess: (_result, id) => {
        queryClient.invalidateQueries({ queryKey: postKeys.lists() });
        queryClient.removeQueries({ queryKey: postKeys.detail(id) });
      },
    },
    queryClient,
  );
}
