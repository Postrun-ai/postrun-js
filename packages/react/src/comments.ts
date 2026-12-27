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
  postsWithdrawCommentWrite,
} from '@postrun/js';
import type {
  PostComment,
  PostCommentList,
  PostsListCommentWritesData,
} from '@postrun/js';
import {
  postsGetCommentWriteOptions,
  postsListCommentWritesOptions,
} from '@postrun/js/query';

import { refreshApprovals } from './approvals';
import { usePostrun } from './context';
import { loadNextPage } from './infinite-list';
import { commentKeys } from './keys';
import type { CommentsTarget } from './keys';
import { usePostrunQuery } from './query';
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
 *
 * On a YouTube video, `data` is a comment write (`object` `comment_write`) that
 * waits for the channel owner, not a comment: nothing is added to the list
 * until the owner approves it and YouTube makes the change. Ask the owner with
 * `useCreateApprovalLink`, and show the waiting writes with {@link useCommentWrites}.
 * The same holds for {@link useUpdateComment} and {@link useDeleteComment}.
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
      onSuccess: (result) => {
        if (result.object === 'comment_write') return refreshApprovals(queryClient);
        const { dry_run: _dryRun, ...comment } = result;
        return addCached(queryClient, target, comment);
      },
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
      onSuccess: (result) => {
        if (result.object === 'comment_write') return refreshApprovals(queryClient);
        const { dry_run: _dryRun, ...updated } = result;
        return changeCached(queryClient, target, (comments) =>
          comments.map((comment) =>
            comment.id === updated.id ? updated : comment,
          ),
        );
      },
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
      onSuccess: (result) => {
        if (result.object === 'comment_write') return refreshApprovals(queryClient);
        const { id } = result;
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

/**
 * List the comment creates, edits and deletes on a YouTube variant, newest
 * first, with their `status`. Pass `status` to narrow it, such as
 * `approval_required` for the writes that wait for the channel owner.
 */
export function useCommentWrites(
  target: CommentsTarget,
  query?: PostsListCommentWritesData['query'],
) {
  return usePostrunQuery((client) =>
    postsListCommentWritesOptions({
      client,
      path: { id: target.postId, variant_id: target.variantId },
      query,
    }),
  );
}

/** Retrieve one comment write by id. Disabled until an id is provided. */
export function useCommentWrite(target: CommentsTarget, writeId: string) {
  return usePostrunQuery((client) => ({
    ...postsGetCommentWriteOptions({
      client,
      path: {
        id: target.postId,
        variant_id: target.variantId,
        write_id: writeId,
      },
    }),
    enabled: Boolean(writeId),
  }));
}

/**
 * Withdraw a comment write that still waits for the channel owner, by id, so
 * it never happens. Retries work as in {@link useCreateComment}.
 */
export function useWithdrawCommentWrite(target: CommentsTarget) {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (writeId: string) =>
        send([target, 'withdraw', writeId], async (key) => {
          const { data } = await postsWithdrawCommentWrite({
            client,
            path: {
              id: target.postId,
              variant_id: target.variantId,
              write_id: writeId,
            },
            headers: { 'Idempotency-Key': key },
          });
          return data;
        }),
      onSuccess: () => refreshApprovals(queryClient),
    },
    queryClient,
  );
}

/** Whether the connected account wrote the comment. */
export function isOwnComment(
  platform: 'facebook_page' | 'instagram',
  comment: PostComment,
): boolean {
  // A Page can edit only its own comments. Instagram always displays the
  // account's own comments, so they can't be hidden:
  // https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-comment/
  return platform === 'facebook_page'
    ? comment.supported_actions.includes('edit')
    : !comment.supported_actions.includes('hide');
}
