import {
  type InfiniteData,
  type Query,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
} from '@tanstack/react-query';

import {
  variantsCreateComment,
  variantsDeleteComment,
  variantsUpdateComment,
} from '@postrun/js';
import type {
  PostComment,
  PostCommentList,
  PostrunClient,
  VariantsUpdateCommentData,
} from '@postrun/js';
import {
  variantsListCommentsInfiniteOptions,
  variantsListCommentsInfiniteQueryKey,
} from '@postrun/js/query';

import { usePostrun } from './context';
import { loadedItems, loadNextPage, NO_ITEMS } from './infinite-list';
import { NEVER_BY_ITSELF, refetchAfterWrite } from './query';
import { sendWithKey } from './request-key';

type CommentPages = InfiniteData<PostCommentList, unknown>;

const NO_COMMENTS: CommentPages = {
  pages: [{ object: 'list', data: [], has_more: false, next_cursor: null }],
  pageParams: [undefined],
};

function commentLists(client: PostrunClient, variantId: string) {
  const path = { id: variantId };
  return {
    all: variantsListCommentsInfiniteQueryKey({ client, path }),
    replies: (parentId: string | null | undefined) =>
      variantsListCommentsInfiniteQueryKey({
        client,
        path,
        query: { parent_id: parentId ?? undefined },
      }),
  };
}

type CommentLists = ReturnType<typeof commentLists>;

function findCached(
  queryClient: QueryClient,
  lists: CommentLists,
  commentId: string,
): PostComment | undefined {
  return queryClient
    .getQueriesData<CommentPages>({ queryKey: lists.all })
    .flatMap(([, list]) => list?.pages.flatMap(({ data }) => data) ?? [])
    .find(({ id }) => id === commentId);
}

async function changeCached(
  queryClient: QueryClient,
  lists: CommentLists,
  change: (comments: PostComment[]) => PostComment[],
): Promise<void> {
  const queryKey = lists.all;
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
  lists: CommentLists,
  comment: PostComment,
): Promise<void> {
  const list = {
    queryKey: lists.replies(comment.parent_id),
    exact: true,
  };
  const neverLoaded = ({ state }: Query) => state.data === undefined;

  await queryClient.invalidateQueries({ ...list, predicate: neverLoaded });
  if (findCached(queryClient, lists, comment.id)) return;

  await changeCached(queryClient, lists, countReply(comment.parent_id, 1));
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

function writeOptions(queryClient: QueryClient, lists: CommentLists) {
  return {
    ...NEVER_BY_ITSELF,
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: lists.all });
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
  variantId: string,
  options?: { parentId?: string; pageSize?: number },
) {
  const { client, queryClient } = usePostrun();
  const path = { id: variantId };
  const { queryKey, queryFn } = variantsListCommentsInfiniteOptions({
    client,
    path,
    query: { parent_id: options?.parentId },
  });
  const page = (cursor?: string) => ({
    path,
    query: { limit: options?.pageSize ?? 20, cursor },
  });
  const query = useInfiniteQuery(
    {
      queryKey,
      queryFn,
      select: loadedItems<PostCommentList>,
      initialPageParam: page(),
      getNextPageParam: ({ next_cursor }) =>
        next_cursor === null ? undefined : page(next_cursor),
      retry: false,
    },
    queryClient,
  );

  return {
    items: query.data?.items ?? NO_ITEMS,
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
 * same input to retry safely, as in `usePostrunMutation`.
 *
 * On a YouTube video, `data` is a comment write (`object` `comment_write`) that
 * waits for the channel owner, not a comment: nothing is added to the list
 * until the owner approves it and YouTube makes the change. Ask the owner with
 * `approvalLinksCreateMutation`, and show the waiting writes with
 * `variantsListCommentWritesOptions`.
 * The same holds for {@link useUpdateComment} and {@link useDeleteComment}.
 */
export function useCreateComment(variantId: string) {
  const { client, queryClient } = usePostrun();
  const lists = commentLists(client, variantId);
  return useMutation(
    {
      mutationFn: (input: { text: string; parentId?: string }) =>
        sendWithKey(queryClient, ['create', variantId, input], async (key) => {
          const { data } = await variantsCreateComment({
            client,
            path: { id: variantId },
            headers: { 'Idempotency-Key': key },
            body: { text: input.text, parent_id: input.parentId },
          });
          if (data.object === 'comment_write') {
            await refetchAfterWrite(queryClient, 'Comment writes');
          } else {
            const { dry_run: _dryRun, ...comment } = data;
            await addCached(queryClient, lists, comment);
          }
          return data;
        }),
      ...writeOptions(queryClient, lists),
    },
    queryClient,
  );
}

/**
 * Change a comment's `text`, or hide it and show it again with `hidden`. Check
 * the comment's `supported_actions` first. Retries work as in
 * {@link useCreateComment}.
 */
export function useUpdateComment(variantId: string) {
  const { client, queryClient } = usePostrun();
  const lists = commentLists(client, variantId);
  return useMutation(
    {
      mutationFn: ({
        commentId,
        ...body
      }: { commentId: string } & VariantsUpdateCommentData['body']) => {
        const path = { id: variantId, comment_id: commentId };
        return sendWithKey(
          queryClient,
          ['update', path, body],
          async (key) => {
            const { data } = await variantsUpdateComment({
              client,
              path,
              headers: { 'Idempotency-Key': key },
              body,
            });
            if (data.object === 'comment_write') {
              await refetchAfterWrite(queryClient, 'Comment writes');
            } else {
              const { dry_run: _dryRun, ...updated } = data;
              await changeCached(queryClient, lists, (comments) =>
                comments.map((comment) =>
                  comment.id === updated.id ? updated : comment,
                ),
              );
            }
            return data;
          },
          ['update', path],
        );
      },
      ...writeOptions(queryClient, lists),
    },
    queryClient,
  );
}

/**
 * Delete a comment from the platform, by comment id. Check the comment's
 * `supported_actions` includes `delete` first. Retries work as in
 * {@link useCreateComment}.
 */
export function useDeleteComment(variantId: string) {
  const { client, queryClient } = usePostrun();
  const lists = commentLists(client, variantId);
  return useMutation(
    {
      mutationFn: (commentId: string) =>
        sendWithKey(queryClient, ['delete', variantId, commentId], async (key) => {
          const { data } = await variantsDeleteComment({
            client,
            path: { id: variantId, comment_id: commentId },
            headers: { 'Idempotency-Key': key },
          });
          if (data.object === 'comment_write') {
            await refetchAfterWrite(queryClient, 'Comment writes');
          } else {
            const deleted = findCached(queryClient, lists, data.id);
            const uncount = countReply(deleted?.parent_id ?? null, -1);
            await changeCached(queryClient, lists, (comments) =>
              uncount(comments.filter(({ id }) => id !== data.id)),
            );
          }
          return data;
        }),
      ...writeOptions(queryClient, lists),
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
