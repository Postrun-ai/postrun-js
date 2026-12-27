import { useEffect } from 'react';

import { focusManager, hashKey, useQuery } from '@tanstack/react-query';
import type { InfiniteData, QueryClient, QueryKey } from '@tanstack/react-query';

import { postsList } from '@postrun/js';
import type { ListPostsQuery, Post, PostList, PostStatus } from '@postrun/js';
import {
  postsListInfiniteQueryKey,
  postsListQueryKey,
} from '@postrun/js/query';

import { usePostrun } from './context';

const POLL_MS = 5000;
/** A scheduled post this late is not going out by itself (its approval is pending, or came too late). */
const OVERDUE_MS = 10 * 60_000;
/** Browsers fire a longer timer at once: https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#maximum_delay_value */
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const IN_FLIGHT: PostStatus[] = ['scheduled', 'publishing'];

type PostFilters = Omit<ListPostsQuery, 'limit' | 'offset'>;

/**
 * Keeps the infinite post lists current. It watches the in-flight posts
 * themselves, not the list on screen: a "Published" list has no row for a post
 * that is still publishing, and one small request replaces a refetch of every
 * loaded page. When one of them moves, the lists refetch.
 */
export function useLivePosts(filters: PostFilters | undefined, live: boolean) {
  const { client, queryClient } = usePostrun();
  const { status: _status, ...scope } = filters ?? {};
  const lists = postsListInfiniteQueryKey({
    client,
    query: filters && scope,
  });
  const query = { ...scope, status: IN_FLIGHT, limit: 100 };
  const queryKey = postsListQueryKey({ client, query });

  useQuery(
    {
      queryKey,
      queryFn: async () => {
        const before = queryClient.getQueryData<PostList>(queryKey);
        const now = (await postsList({ client, query })).data;
        const moved = before && progress(before) !== progress(now);

        if (moved || hasSettled(shownPosts(queryClient, lists), now)) {
          // Rejecting keeps `before` in the cache, so the next poll tries again.
          await queryClient.invalidateQueries(
            { queryKey: lists },
            { throwOnError: true },
          );
        }
        return now;
      },
      enabled: live,
      refetchInterval: ({ state }) =>
        nextCheck([
          ...(state.data?.data ?? []),
          ...shownPosts(queryClient, lists),
        ]),
    },
    queryClient,
  );

  // Not `refetchOnWindowFocus`: it needs a mounted QueryClient, and the
  // provider's private one is not mounted.
  useEffect(() => {
    if (!live) return;
    return focusManager.subscribe((focused) => {
      if (!focused) return;
      void queryClient.invalidateQueries(
        { queryKey: postsListQueryKey({ client }) },
        { cancelRefetch: false },
      );
    });
  }, [client, queryClient, live]);
}

function shownPosts(queryClient: QueryClient, lists: QueryKey): Post[] {
  return queryClient
    .getQueriesData<InfiniteData<PostList>>({ queryKey: lists, type: 'active' })
    .flatMap(([, list]) => list?.pages.flatMap(({ data }) => data) ?? []);
}

/** A list still shows a post as in flight, and the server says it is done. */
function hasSettled(shown: Post[], inFlight: PostList): boolean {
  const ids = new Set(inFlight.data.map(({ id }) => id));
  return (
    !inFlight.has_more &&
    shown.some(({ id, status }) => IN_FLIGHT.includes(status) && !ids.has(id))
  );
}

/** Changes when a post enters, leaves, is edited, or one of its variants moves. */
function progress({ total, data }: PostList): string {
  return hashKey([
    total,
    data.map(({ id, updated_at, variants }) => [
      id,
      updated_at,
      variants.map(({ status }) => status),
    ]),
  ]);
}

/** Poll while a post is publishing; sleep until the next scheduled one is due. */
function nextCheck(posts: Post[]): number | false {
  const waits = posts.flatMap(({ status, schedule_at }) => {
    if (status === 'publishing') return [POLL_MS];
    if (status !== 'scheduled' || schedule_at === null) return [];
    const wait = Date.parse(schedule_at) - Date.now();
    return wait > -OVERDUE_MS ? [Math.max(wait, POLL_MS)] : [];
  });
  return waits.length > 0 ? Math.min(...waits, LONGEST_TIMER_MS) : false;
}
