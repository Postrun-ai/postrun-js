import type { UseQueryResult } from '@tanstack/react-query';

import type { Post, PostList, PostrunClient, PostsListData } from '@postrun/js';
import {
  postsGetOptions,
  postsListInfiniteOptions,
  postsListOptions,
} from '@postrun/js/query';

import { usePostrun } from './context';
import { type InfiniteList, useInfiniteList } from './infinite-list';
import { type PostFilters, nextCheck, useLivePosts } from './live-posts';
import { usePostrunQuery } from './query';

/** Per-hook live-poll control: live is on by default; `{ live: false }` opts out. */
export interface LiveOptions {
  /** Check for changes on a timer while a post can still change (default `true`). */
  live?: boolean;
}

/**
 * List posts with append-style ("load more") pagination. Render `items`, and
 * call `loadMore()` while `hasMore`. `pageSize` defaults to 20. `filters` are
 * the `GET /v1/posts` query minus paging, and the list is cached under
 * `postsListInfiniteQueryKey({ client, query: filters })`.
 *
 * It is live by default, and refetches when a variant moves. It checks:
 * - every 5 seconds while a variant is `publishing` or `waiting_for_media`, and
 *   from the moment a scheduled post is due;
 * - once a minute while a variant is `approval_required`, `approval_rejected`
 *   (the owner can still approve it), `held` or `unconfirmed`.
 *
 * A post joins or leaves a `variant_status`-filtered list as its variants
 * change. The checks stop once the API refuses them, for example because the
 * token lost its access. `refetch()` starts them again. Pass `{ live: false }`
 * to stop them yourself.
 */
export function usePostsInfinite(
  filters?: PostFilters,
  options?: { pageSize?: number } & LiveOptions,
): InfiniteList<Post> {
  const { client } = usePostrun();
  const live = options?.live !== false;
  const checks = useLivePosts(filters, live);
  const list = useInfiniteList(
    postsListInfiniteOptions({ client, query: filters }),
    { pageSize: options?.pageSize },
  );
  return {
    ...list,
    refetch: () => {
      list.refetch();
      if (live) void checks.refetch();
    },
  };
}

/**
 * One page of posts for a calendar or a queue, such as a `schedule_at` window
 * with `scheduled_after` and `scheduled_before`. It is cached under
 * `postsListQueryKey({ client, query })`. It is live as in
 * {@link usePostsInfinite}. Pass `{ live: false }` to stop the checks.
 */
export function useCalendar(
  query?: PostsListData['query'],
  options?: LiveOptions,
): UseQueryResult<PostList, Error> {
  return usePostrunQuery((client: PostrunClient) => ({
    ...postsListOptions({ client, query }),
    refetchInterval: ({ state }) =>
      options?.live !== false && nextCheck(state.data?.data ?? [], state.error),
  }));
}

/**
 * One post by ID. It is live as in {@link usePostsInfinite}, so the checks also
 * stop when the post is deleted. Pass `{ live: false }` to stop them yourself.
 */
export function usePost(
  id: string,
  options?: LiveOptions,
): UseQueryResult<Post, Error> {
  return usePostrunQuery((client: PostrunClient) => ({
    ...postsGetOptions({ client, path: { id } }),
    enabled: Boolean(id),
    refetchInterval: ({ state: { data, error } }) =>
      options?.live !== false && nextCheck(data ? [data] : [], error),
  }));
}
