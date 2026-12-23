import type { ListMediaQuery, ListPostsQuery } from '@postrun/js';

/** Root namespace so our cache never collides with the host app's own queries. */
const ROOT = 'postrun';

/** Query-key factory for posts (list filtered by query; detail by id). */
export const postKeys = {
  all: [ROOT, 'posts'] as const,
  lists: () => [...postKeys.all, 'list'] as const,
  list: (query?: ListPostsQuery) => [...postKeys.lists(), query ?? {}] as const,
  // Nested under lists() so a create/update/delete invalidating lists() also
  // refreshes the infinite cache; distinct tail so the two cache shapes (a
  // single Page vs accumulated pages) never collide on one key. The filter omits
  // limit/offset — the infinite hook owns pagination, so they never key the cache.
  infinite: (query?: Omit<ListPostsQuery, 'limit' | 'offset'>) =>
    [...postKeys.lists(), 'infinite', query ?? {}] as const,
  details: () => [...postKeys.all, 'detail'] as const,
  detail: (id: string) => [...postKeys.details(), id] as const,
};

/** The published post variant whose comments a hook reads or writes. */
export interface CommentsTarget {
  postId: string;
  variantId: string;
}

/** Query-key factory for comments (each list keyed by the comment it replies to). */
export const commentKeys = {
  all: [ROOT, 'comments'] as const,
  variant: ({ postId, variantId }: CommentsTarget) =>
    [...commentKeys.all, postId, variantId] as const,
  list: (target: CommentsTarget, parentId?: string | null) =>
    [...commentKeys.variant(target), parentId ?? null] as const,
};

/** Query-key factory for media assets (list filtered by query; detail by id). */
export const mediaKeys = {
  all: [ROOT, 'media'] as const,
  lists: () => [...mediaKeys.all, 'list'] as const,
  list: (query?: ListMediaQuery) => [...mediaKeys.lists(), query ?? {}] as const,
  // Nested under lists() so an upload/update/delete invalidating lists() also
  // refreshes the infinite cache; distinct tail so the two cache shapes (a
  // single Page vs accumulated pages) never collide on one key. The filter omits
  // limit/offset — the infinite hook owns pagination, so they never key the cache.
  infinite: (query?: Omit<ListMediaQuery, 'limit' | 'offset'>) =>
    [...mediaKeys.lists(), 'infinite', query ?? {}] as const,
  details: () => [...mediaKeys.all, 'detail'] as const,
  detail: (id: string) => [...mediaKeys.details(), id] as const,
};
