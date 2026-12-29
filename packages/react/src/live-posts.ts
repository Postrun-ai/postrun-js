import { hashKey, useQuery } from '@tanstack/react-query';
import type {
  InfiniteData,
  QueryClient,
  QueryFilters,
} from '@tanstack/react-query';

import { postsList } from '@postrun/js';
import type {
  Post,
  PostList,
  PostsListData,
  PostVariantStatus,
} from '@postrun/js';
import {
  postsListInfiniteQueryKey,
  postsListQueryKey,
} from '@postrun/js/query';

import { isRefusedForGood, usePostrun } from './context';

const POLL_MS = 5000;
const WAITING_POLL_MS = 60_000;
/** A scheduled post this late is not going out by itself (its approval is pending, or came too late). */
const OVERDUE_MS = 10 * 60_000;
/** Browsers fire a longer timer at once: https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout#maximum_delay_value */
const LONGEST_TIMER_MS = 2 ** 31 - 1;
const IN_FLIGHT: PostVariantStatus[] = [
  'scheduled',
  'held',
  'waiting_for_media',
  'approval_required',
  'approval_rejected',
  'publishing',
  'unconfirmed',
];

export type PostFilters = Omit<
  NonNullable<PostsListData['query']>,
  'limit' | 'offset'
>;

const isInFlight = ({ variants }: Post): boolean =>
  variants.some(({ status }) => IN_FLIGHT.includes(status));

/**
 * Keeps the infinite post lists current. It watches the in-flight posts
 * themselves, not the list on screen: a "Published" list has no row for a post
 * that is still publishing, and one small request replaces a refetch of every
 * loaded page. When one of them moves, the lists refetch.
 */
export function useLivePosts(filters: PostFilters | undefined, live: boolean) {
  const { client, queryClient } = usePostrun();
  const {
    variant_status: _status,
    platform: _platform,
    connection_id: _connection,
    ...scope
  } = filters ?? {};
  const isScoped = Object.values(scope).some((value) => value !== undefined);
  const lists: QueryFilters = {
    queryKey: postsListInfiniteQueryKey({
      client,
      query: isScoped ? scope : undefined,
    }),
    predicate: ({ state }) => !isRefusedForGood(state.error),
  };
  const query = { ...scope, variant_status: IN_FLIGHT, limit: 100 };
  const queryKey = postsListQueryKey({ client, query });

  return useQuery(
    {
      queryKey,
      queryFn: async ({ signal }) => {
        const before = queryClient.getQueryData<PostList>(queryKey);
        const now = (await postsList({ client, query, signal })).data;
        const moved = before && progress(before) !== progress(now);

        if (moved || hasSettled(shownPosts(queryClient, lists), now)) {
          // Rejecting keeps `before` in the cache, so the next poll tries again.
          await queryClient
            .invalidateQueries(lists, { throwOnError: true })
            .catch((error: unknown) => {
              if (!isRefusedForGood(error)) throw error;
            });
        }
        return now;
      },
      enabled: live,
      refetchInterval: ({ state }) =>
        nextCheck(
          [
            ...(state.data?.data ?? []),
            ...shownPosts(queryClient, lists),
          ],
          state.error,
        ),
    },
    queryClient,
  );
}

function shownPosts(queryClient: QueryClient, lists: QueryFilters): Post[] {
  return queryClient
    .getQueriesData<
      InfiniteData<PostList>
    >({ ...lists, type: 'active' })
    .flatMap(([, list]) => list?.pages.flatMap(({ data }) => data) ?? []);
}

/** A list still shows a post as in flight, and the server says it is done. */
function hasSettled(shown: Post[], inFlight: PostList): boolean {
  const ids = new Set(inFlight.data.map(({ id }) => id));
  return (
    !inFlight.has_more &&
    shown.some((post) => isInFlight(post) && !ids.has(post.id))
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

/** How long until posts on screen are read again, or `false` for never. */
export function nextCheck(posts: Post[], error: unknown): number | false {
  if (isRefusedForGood(error)) return false;
  const waits = posts.flatMap(({ variants, schedule_at }) => {
    const wait =
      schedule_at === null ? Infinity : Date.parse(schedule_at) - Date.now();
    const untilDue = wait > -OVERDUE_MS ? Math.max(wait, POLL_MS) : Infinity;
    return variants.map(({ status }) => untilNextCheck(status, untilDue));
  });
  const next = Math.min(...waits);
  return next === Infinity ? false : Math.min(next, LONGEST_TIMER_MS);
}

function untilNextCheck(status: PostVariantStatus, untilDue: number): number {
  switch (status) {
    case 'publishing':
    case 'waiting_for_media':
      return POLL_MS;
    case 'scheduled':
      return untilDue;
    case 'held':
    case 'approval_required':
      return Math.min(untilDue, WAITING_POLL_MS);
    case 'approval_rejected':
    case 'unconfirmed':
      return WAITING_POLL_MS;
    default:
      return Infinity;
  }
}
