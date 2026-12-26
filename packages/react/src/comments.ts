import {
  type InfiniteData,
  type Query,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
} from '@tanstack/react-query';

import {
  postsCreateComment,
  postsDeleteComment,
  postsListComments,
  postsUpdateComment,
} from '@postrun/js';
import type { PostComment, PostCommentList } from '@postrun/js';

import { usePostrun } from './context';
import { loadNextPage } from './infinite-list';
import { commentKeys } from './keys';
import type { CommentsTarget } from './keys';
import { useRequestKey } from './request-key';

type CommentPages = InfiniteData<PostCommentList, string | null>;

const NO_COMMENTS: CommentPages = {
  pages: [{ object: 'list', data: [], has_more: false, next_cursor: null }],
  pageParams: [null],
};

function findCached(
  queryClient: QueryClient,
  target: CommentsTarget,
  commentId: string,
): PostComment | undefined {
  return queryClient
    .getQueriesData<CommentPages>({ queryKey: commentKeys.variant(target) })
    .flatMap(([, list]) => list?.pages.flatMap(({ data }) => data) ?? [])
    .find(({ id }) => id === commentId);
}

async function changeCached(
  queryClient: QueryClient,
  target: CommentsTarget,
  change: (comments: PostComment[]) => PostComment[],
): Promise<void> {
  const queryKey = commentKeys.variant(target);
  const isLoadingMore = ({ state }: Query) =>
    state.fetchStatus === 'fetching' && Boolean(state.fetchMeta?.fetchMore);

  await queryClient.cancelQueries({
    queryKey,
    predicate: (query) =>
      query.state.data !== undefined && !isLoadingMore(query),
  });
  await Promise.allSettled(
    queryClient
      .getQueryCache()
      .findAll({ queryKey, predicate: isLoadingMore })
      .map(({ promise }) => promise),
  );
  queryClient.setQueriesData<CommentPages>(
    { queryKey },
    (list) =>
      list && {
        ...list,
        pages: list.pages.map((page) => ({ ...page, data: change(page.data) })),
      },
  );
}

async function addCached(
  queryClient: QueryClient,
  target: CommentsTarget,
  comment: PostComment,
): Promise<void> {
  const list = {
    queryKey: commentKeys.list(target, comment.parent_id),
    exact: true,
  };
  const neverLoaded = ({ state }: Query) => state.data === undefined;

  await queryClient.invalidateQueries({ ...list, predicate: neverLoaded });
  if (findCached(queryClient, target, comment.id)) return;

  await changeCached(queryClient, target, countReply(comment.parent_id, 1));
  const loaded = queryClient.getQueryData<CommentPages>(list.queryKey);
  const { pages, pageParams } = loaded ?? NO_COMMENTS;
  queryClient.setQueryData<CommentPages>(list.queryKey, {
    pages: pages.map((page, index) =>
      index === 0 ? { ...page, data: [comment, ...page.data] } : page,
    ),
    pageParams,
  });
  if (!loaded) void queryClient.invalidateQueries(list);
}

function countReply(parentId: string | null, change: 1 | -1) {
  return (comments: PostComment[]) =>
    comments.map((comment) =>
      comment.id === parentId && comment.reply_count !== null
        ? { ...comment, reply_count: comment.reply_count + change }
        : comment,
    );
}

function rereadOnError(queryClient: QueryClient, target: CommentsTarget) {
  return {
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: commentKeys.variant(target),
      });
    },
  };
}

/**
 * List the comments on a published post variant, or the replies to one of them
 * with `parentId`. Render `items`, and call `loadMore()` while `hasMore`.
 * `pageSize` defaults to 20. Check the variant's `supported_actions` includes
 * `comment` first.
 */
export function useComments(
  target: CommentsTarget,
  options?: { parentId?: string; pageSize?: number },
) {
  const { client, queryClient } = usePostrun();
  const queryKey = commentKeys.list(target, options?.parentId);
  const query = useInfiniteQuery(
    {
      queryKey,
      queryFn: async ({ pageParam }: { pageParam: string | null }) =>
        (
          await postsListComments({
            client,
            path: { id: target.postId, variant_id: target.variantId },
            query: {
              limit: options?.pageSize ?? 20,
              cursor: pageParam ?? undefined,
              parent_id: options?.parentId,
            },
          })
        ).data,
      initialPageParam: null,
      getNextPageParam: (last) => last.next_cursor,
      retry: false,
    },
    queryClient,
  );

  return {
    items: query.data?.pages.flatMap((page) => page.data) ?? [],
    loadMore: () => loadNextPage(queryClient, queryKey, query),
    hasMore: query.hasNextPage,
    isLoading: query.isLoading,
    isLoadingMore: query.isFetchingNextPage,
    isFetching: query.isFetching,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
  };
}

/**
 * Comment on a published post variant, or reply to a comment with `parentId`.
 * The new comment goes first in its cached list. Call `mutate` again with the
 * same input to retry safely, as in {@link useEditPostVariant}.
 */
export function useCreateComment(target: CommentsTarget) {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (input: { text: string; parentId?: string }) =>
        send([target, input], async (key) => {
          const { data } = await postsCreateComment({
            client,
            path: { id: target.postId, variant_id: target.variantId },
            headers: { 'Idempotency-Key': key },
            body: { text: input.text, parent_id: input.parentId },
          });
          return data;
        }),
      onSuccess: ({ dry_run: _dryRun, ...comment }) =>
        addCached(queryClient, target, comment),
      ...rereadOnError(queryClient, target),
    },
    queryClient,
  );
}

/**
 * Change a comment's `text`, or hide it and show it again with `hidden`. Check
 * the comment's `supported_actions` first.
 */
export function useUpdateComment(target: CommentsTarget) {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async ({
        commentId,
        ...body
      }: {
        commentId: string;
        text?: string;
        hidden?: boolean;
      }) => {
        const { data } = await postsUpdateComment({
          client,
          path: {
            id: target.postId,
            variant_id: target.variantId,
            comment_id: commentId,
          },
          body,
        });
        return data;
      },
      onSuccess: ({ dry_run: _dryRun, ...updated }) =>
        changeCached(queryClient, target, (comments) =>
          comments.map((comment) =>
            comment.id === updated.id ? updated : comment,
          ),
        ),
      ...rereadOnError(queryClient, target),
    },
    queryClient,
  );
}

/**
 * Delete a comment from the platform, by comment id. Check the comment's
 * `supported_actions` includes `delete` first. Retries work as in
 * {@link useCreateComment}.
 */
export function useDeleteComment(target: CommentsTarget) {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (commentId: string) =>
        send([target, commentId], async (key) => {
          const { data } = await postsDeleteComment({
            client,
            path: {
              id: target.postId,
              variant_id: target.variantId,
              comment_id: commentId,
            },
            headers: { 'Idempotency-Key': key },
          });
          return data;
        }),
      onSuccess: ({ id }) => {
        const deleted = findCached(queryClient, target, id);
        const uncount = countReply(deleted?.parent_id ?? null, -1);
        return changeCached(queryClient, target, (comments) =>
          uncount(comments.filter((comment) => comment.id !== id)),
        );
      },
      ...rereadOnError(queryClient, target),
    },
    queryClient,
  );
}

/** Whether the connected account wrote the comment. */
export function isOwnComment(
  platform: 'facebook_page' | 'instagram' | 'youtube',
  comment: PostComment,
): boolean {
  // A Page or a channel can edit only its own comments:
  // https://developers.google.com/youtube/v3/docs/comments/update
  // Instagram always displays the account's own comments, so they can't be
  // hidden:
  // https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-comment/
  return platform === 'instagram'
    ? !comment.supported_actions.includes('hide')
    : comment.supported_actions.includes('edit');
}
