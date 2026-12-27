import { QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import type {
  PostComment,
  PostsListCommentWritesData,
  StoredCommentWrite,
} from '@postrun/js';
import { postsListCommentWritesOptions } from '@postrun/js/query';

import {
  type CommentsTarget,
  isOwnComment,
  useComments,
  useCreateComment,
  useDeleteComment,
  useUpdateComment,
  useWithdrawCommentWrite,
} from './comments';
import { PostrunProvider } from './context';
import { usePostrunQuery } from './query';
import { testWrapper } from './test-utils';

const useCommentWrites = (
  { postId, variantId }: CommentsTarget,
  query?: PostsListCommentWritesData['query'],
) =>
  usePostrunQuery((client) =>
    postsListCommentWritesOptions({
      client,
      path: { id: postId, variant_id: variantId },
      query,
    }),
  );

afterEach(() => vi.unstubAllGlobals());

const TARGET = { postId: 'post_1', variantId: 'pv_1' };

function comment(id: string, fields: Partial<PostComment> = {}): PostComment {
  return {
    object: 'comment',
    id,
    parent_id: null,
    text: id,
    author: null,
    like_count: 0,
    reply_count: 0,
    hidden: false,
    supported_actions: ['reply', 'hide', 'delete'],
    created_at: '2026-10-14T09:30:00.000Z',
    ...fields,
  };
}

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

function lost(): never {
  throw new TypeError('Failed to fetch');
}

const failed = (code: string) =>
  new Response(JSON.stringify({ status: 502, code }), {
    status: 502,
    headers: { 'content-type': 'application/problem+json' },
  });

/** Serves `threads` (keyed by parent id, `post` for the post itself) in pages
 * whose cursor is the next index, and answers writes in turn. */
function serve(
  threads: Record<string, PostComment[]>,
  ...answers: (() => unknown)[]
) {
  const reads: URL[] = [];
  const writes: Request[] = [];
  const held = new Map<string, Promise<void>>();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method !== 'GET') {
        writes.push(request.clone());
        const answer = answers.shift()?.();
        return answer instanceof Response ? answer : json(answer);
      }
      const url = new URL(request.url);
      reads.push(url);
      const thread = url.searchParams.get('parent_id') ?? 'post';
      const start = Number(url.searchParams.get('cursor') ?? 0);
      const end = start + Number(url.searchParams.get('limit'));
      const all = threads[thread] ?? [];
      const has_more = end < all.length;
      const page = json({
        object: 'list',
        data: all.slice(start, end),
        has_more,
        next_cursor: has_more ? String(end) : null,
      });
      await held.get(thread);
      return page;
    }),
  );
  return {
    threads,
    reads,
    writes,
    /** Holds back a thread's reads until the returned function is called. */
    hold(thread: string) {
      let release = () => {};
      held.set(thread, new Promise((resolve) => (release = resolve)));
      return () => {
        held.delete(thread);
        release();
      };
    },
  };
}

/** The post's comments, and the three writes. */
function renderComments(pageSize?: number, wrapper = testWrapper()) {
  return renderHook(
    () => ({
      comments: useComments(TARGET, { pageSize }),
      create: useCreateComment(TARGET),
      update: useUpdateComment(TARGET),
      remove: useDeleteComment(TARGET),
    }),
    { wrapper },
  );
}

/** Opens the replies to comment `a`. */
const renderReplies = (wrapper: ReturnType<typeof testWrapper>) =>
  renderHook(() => useComments(TARGET, { parentId: 'a' }), { wrapper });

const ids = (list: { items: PostComment[] }) => list.items.map(({ id }) => id);

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test('loadMore appends pages by cursor until the last one', async () => {
  const { reads } = serve({ post: [comment('a'), comment('b'), comment('c')] });
  const { result } = renderComments(2);

  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a', 'b']));
  expect(result.current.comments.hasMore).toBe(true);

  act(() => result.current.comments.loadMore());
  await waitFor(() =>
    expect(ids(result.current.comments)).toEqual(['a', 'b', 'c']),
  );
  expect(result.current.comments.hasMore).toBe(false);
  expect(reads[0]?.pathname).toMatch(
    /\/posts\/post_1\/variants\/pv_1\/comments$/,
  );
  expect(reads.map((url) => url.searchParams.get('cursor'))).toEqual([
    null,
    '2',
  ]);
});

test('a new comment goes first, with no list refetch', async () => {
  const { reads, writes } = serve({ post: [comment('a'), comment('b')] }, () => ({
    ...comment('new'),
    dry_run: false,
  }));
  const { result } = renderComments(1);
  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a']));
  act(() => result.current.comments.loadMore());
  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a', 'b']));

  await act(() => result.current.create.mutateAsync({ text: 'new' }));

  expect(await writes[0]?.json()).toEqual({ text: 'new' });
  await act(settle);
  expect(result.current.comments.items).toEqual([
    comment('new'),
    comment('a'),
    comment('b'),
  ]);
  expect(reads).toHaveLength(2);
});

test('a reply shows in a thread that was never loaded, and is counted', async () => {
  const world = serve(
    { post: [comment('a', { reply_count: 1 }), comment('b')] },
    () => ({ ...comment('new', { parent_id: 'a' }), dry_run: false }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PostrunProvider getToken={() => 'tok'} queryClient={queryClient}>
      {children}
    </PostrunProvider>
  );
  const { result } = renderComments(undefined, wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));

  await act(() =>
    result.current.create.mutateAsync({ text: 'new', parentId: 'a' }),
  );

  expect(await world.writes[0]?.json()).toEqual({ text: 'new', parent_id: 'a' });
  await act(settle);
  expect(result.current.comments.items).toEqual([
    comment('a', { reply_count: 2 }),
    comment('b'),
  ]);
  expect(world.reads).toHaveLength(1);

  world.threads.a = [comment('new'), comment('old')];
  const release = world.hold('a');
  const { result: replies } = renderReplies(wrapper);
  expect(ids(replies.current)).toEqual(['new']);
  release();
  await waitFor(() => expect(ids(replies.current)).toEqual(['new', 'old']));
});

test('Instagram: a reply to a reply shows in the thread, uncounted', async () => {
  serve(
    {
      post: [comment('a', { reply_count: null })],
      a: [comment('r1', { parent_id: 'a', reply_count: null })],
    },
    () => ({
      ...comment('r2', { parent_id: 'a', reply_count: null }),
      dry_run: false,
    }),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(ids(replies.current)).toEqual(['r1']));

  await act(() =>
    result.current.create.mutateAsync({ text: 'r2', parentId: 'r1' }),
  );

  await waitFor(() => expect(ids(replies.current)).toEqual(['r2', 'r1']));
  expect(result.current.comments.items).toEqual([
    comment('a', { reply_count: null }),
  ]);
});

test('a reply sent while its thread loads joins the other replies', async () => {
  const world = serve(
    {
      post: [comment('a', { reply_count: 1 })],
      a: [comment('old', { parent_id: 'a' })],
    },
    () => ({ ...comment('new', { parent_id: 'a' }), dry_run: false }),
  );
  const release = world.hold('a');
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(1));

  await act(async () => {
    const sent = result.current.create.mutateAsync({ text: 'new', parentId: 'a' });
    await settle();
    release();
    await sent;
  });

  await waitFor(() => expect(ids(replies.current)).toEqual(['new', 'old']));
});

test('an edited or hidden comment is replaced where it is listed', async () => {
  const edited = comment('b', { text: 'edited' });
  const hidden = comment('r', { parent_id: 'a', hidden: true });
  const { writes } = serve(
    {
      post: [comment('a'), comment('b')],
      a: [comment('r', { parent_id: 'a' })],
    },
    () => ({ ...edited, dry_run: false }),
    () => ({ ...hidden, dry_run: false }),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));
  await waitFor(() => expect(replies.current.items).toHaveLength(1));

  await act(async () => {
    await result.current.update.mutateAsync({ commentId: 'b', text: 'edited' });
    await result.current.update.mutateAsync({ commentId: 'r', hidden: true });
  });

  expect(new URL(writes[0]?.url ?? '').pathname).toMatch(/\/comments\/b$/);
  expect(await writes[0]?.json()).toEqual({ text: 'edited' });
  expect(await writes[1]?.json()).toEqual({ hidden: true });
  await act(settle);
  expect(result.current.comments.items).toEqual([comment('a'), edited]);
  expect(replies.current.items).toEqual([hidden]);
});

test('a deleted reply leaves its thread and the count', async () => {
  const { reads, writes } = serve(
    {
      post: [comment('a', { reply_count: 2 }), comment('b')],
      a: [comment('r1', { parent_id: 'a' }), comment('r2', { parent_id: 'a' })],
    },
    () => ({ object: 'comment', id: 'r1', deleted: true, dry_run: false }),
    () => ({ object: 'comment', id: 'b', deleted: true, dry_run: false }),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));
  await waitFor(() => expect(replies.current.items).toHaveLength(2));

  await act(async () => {
    await result.current.remove.mutateAsync('r1');
    await result.current.remove.mutateAsync('b');
  });

  expect(new URL(writes[0]?.url ?? '').pathname).toMatch(/\/comments\/r1$/);
  await act(settle);
  expect(ids(replies.current)).toEqual(['r2']);
  expect(result.current.comments.items).toEqual([
    comment('a', { reply_count: 1 }),
  ]);
  expect(reads).toHaveLength(2);
});

test('a read that started before a write never replaces its result', async () => {
  const world = serve({ post: [comment('a'), comment('b')] }, () => ({
    object: 'comment',
    id: 'a',
    deleted: true,
    dry_run: false,
  }));
  const { result } = renderComments();
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));

  const release = world.hold('post');
  await act(async () => {
    result.current.comments.refetch();
    await result.current.remove.mutateAsync('a');
    release();
    await settle();
  });

  expect(ids(result.current.comments)).toEqual(['b']);
});

test('a write keeps the next page that is loading', async () => {
  const world = serve(
    { post: [comment('a'), comment('b'), comment('c')] },
    () => ({ object: 'comment', id: 'a', deleted: true, dry_run: false }),
  );
  const { result } = renderComments(2);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));

  const release = world.hold('post');
  await act(async () => {
    result.current.comments.loadMore();
    await settle();
    const removed = result.current.remove.mutateAsync('a');
    await settle();
    release();
    await removed;
    await settle();
  });

  expect(ids(result.current.comments)).toEqual(['b', 'c']);
});

test('a write keeps the next page that waits for a refetch', async () => {
  const world = serve(
    { post: [comment('a'), comment('b'), comment('c')] },
    () => ({ object: 'comment', id: 'a', deleted: true, dry_run: false }),
  );
  const { result } = renderComments(2);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));

  const release = world.hold('post');
  await act(async () => {
    result.current.comments.refetch();
    result.current.comments.loadMore();
    await settle();
    const removed = result.current.remove.mutateAsync('a');
    await settle();
    release();
    await removed;
    await settle();
  });

  expect(ids(result.current.comments)).toEqual(['b', 'c']);
});

test('a write leaves a thread that is still loading to finish', async () => {
  const world = serve(
    { post: [comment('a'), comment('b')], a: [comment('r', { parent_id: 'a' })] },
    () => ({ object: 'comment', id: 'b', deleted: true, dry_run: false }),
  );
  const release = world.hold('a');
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(2));

  await act(() => result.current.remove.mutateAsync('b'));
  release();

  await waitFor(() => expect(ids(replies.current)).toEqual(['r']));
});

test('retrying a comment whose response was lost posts and shows it once', async () => {
  const sent = comment('new', { parent_id: 'a' });
  const world = serve(
    { post: [comment('a')], a: [] },
    () => {
      world.threads.post = [comment('a', { reply_count: 1 })];
      world.threads.a = [sent];
      return lost();
    },
    () => ({ ...sent, dry_run: false }),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(1));
  await waitFor(() => expect(replies.current.isLoading).toBe(false));

  const input = { text: 'new', parentId: 'a' };
  await act(() => result.current.create.mutateAsync(input).catch(() => undefined));
  await waitFor(() => expect(ids(replies.current)).toEqual(['new']));
  await waitFor(() =>
    expect(result.current.comments.items[0]?.reply_count).toBe(1),
  );
  await act(() => result.current.create.mutateAsync(input));

  const keys = world.writes.map((call) => call.headers.get('Idempotency-Key'));
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  await act(settle);
  expect(ids(replies.current)).toEqual(['new']);
  expect(result.current.comments.items[0]?.reply_count).toBe(1);
});

test.each([
  ['comment_failed', 2],
  ['internal_error', 1],
])('retries after %s use %i Idempotency-Key(s) per write', async (code, used) => {
  const { writes } = serve(
    {},
    () => failed(code),
    () => ({ ...comment('new'), dry_run: false }),
    () => failed(code),
    () => ({ object: 'comment', id: 'new', deleted: true, dry_run: false }),
  );
  const { result } = renderComments();

  await act(async () => {
    const { create, remove } = result.current;
    await create.mutateAsync({ text: 'new' }).catch(() => undefined);
    await create.mutateAsync({ text: 'new' });
    await remove.mutateAsync('new').catch(() => undefined);
    await remove.mutateAsync('new');
  });

  const keys = writes.map((call) => call.headers.get('Idempotency-Key'));
  expect(keys).not.toContain(null);
  expect(new Set(keys.slice(0, 2)).size).toBe(used);
  expect(new Set(keys.slice(2)).size).toBe(used);
});

test('hiding again after a lost hide and an unhide is a new request', async () => {
  const shown = { ...comment('a'), dry_run: false };
  const { writes } = serve(
    { post: [comment('a')] },
    lost,
    () => shown,
    () => ({ ...shown, hidden: true }),
  );
  const { result } = renderComments();
  await waitFor(() => expect(result.current.comments.items).toHaveLength(1));

  const { update } = result.current;
  await act(async () => {
    await update
      .mutateAsync({ commentId: 'a', hidden: true })
      .catch(() => undefined);
    await update.mutateAsync({ commentId: 'a', hidden: false });
    await update.mutateAsync({ commentId: 'a', hidden: true });
  });

  expect(writes).toHaveLength(3);
  const keys = writes.flatMap(
    (call) => call.headers.get('Idempotency-Key') ?? [],
  );
  expect(new Set(keys).size).toBe(keys.length);
});

function commentWrite(
  action: StoredCommentWrite['action'],
  commentId: string | null = null,
): StoredCommentWrite {
  return {
    object: 'comment_write',
    id: `cw_${action}`,
    post_id: TARGET.postId,
    variant_id: TARGET.variantId,
    action,
    comment_id: commentId,
    parent_id: null,
    text: action === 'delete' ? null : 'new',
    status: 'approval_required',
    approved_at: null,
    comment: null,
    error: null,
    created_at: '2026-12-27T09:00:00.000Z',
    dry_run: false,
  };
}

test('YouTube: a comment write changes no listed comment and refetches the waiting writes', async () => {
  const { reads } = serve(
    { post: [comment('a')] },
    () => commentWrite('create'),
    () => commentWrite('edit', 'a'),
    () => commentWrite('delete', 'a'),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  renderHook(() => useCommentWrites(TARGET), { wrapper });
  const writeReads = () =>
    reads.filter(({ pathname }) => pathname.endsWith('/comment-writes')).length;
  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a']));
  await waitFor(() => expect(writeReads()).toBe(1));

  const writes: (() => Promise<{ object: string }>)[] = [
    () => result.current.create.mutateAsync({ text: 'new' }),
    () => result.current.update.mutateAsync({ commentId: 'a', text: 'new' }),
    () => result.current.remove.mutateAsync('a'),
  ];
  for (const [index, write] of writes.entries()) {
    const written = await act(write);
    expect(written.object).toBe('comment_write');
    await act(settle);
    expect(result.current.comments.items).toEqual([comment('a')]);
    expect(writeReads()).toBe(index + 2);
  }
});

test('withdrawing a comment write refetches the waiting writes', async () => {
  const reads: URL[] = [];
  const writes: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method === 'GET') {
        reads.push(new URL(request.url));
        return json({ object: 'list', data: [], total: 0, has_more: false });
      }
      writes.push(request);
      return json({
        object: 'comment_write',
        id: 'cw_1',
        deleted: true,
        dry_run: false,
      });
    }),
  );
  const { result } = renderHook(
    () => ({
      writes: useCommentWrites(TARGET, { status: 'approval_required' }),
      withdraw: useWithdrawCommentWrite(TARGET),
    }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.writes.isSuccess).toBe(true));

  await act(() => result.current.withdraw.mutateAsync('cw_1'));

  expect(reads[0]?.pathname).toMatch(
    /\/posts\/post_1\/variants\/pv_1\/comment-writes$/,
  );
  expect(reads[0]?.searchParams.get('status')).toBe('approval_required');
  expect(writes[0]?.method).toBe('DELETE');
  expect(new URL(writes[0]!.url).pathname).toMatch(/\/comment-writes\/cw_1$/);
  expect(writes[0]?.headers.get('Idempotency-Key')).toBeTruthy();
  await waitFor(() => expect(reads).toHaveLength(2));
});

test('isOwnComment reads ownership from the supported actions', () => {
  const own = comment('a', { supported_actions: ['reply', 'edit', 'delete'] });
  const hideable = comment('b', { supported_actions: ['reply', 'hide', 'delete'] });
  const unhideable = comment('c', { supported_actions: ['reply', 'delete'] });

  expect(isOwnComment('facebook_page', own)).toBe(true);
  expect(isOwnComment('facebook_page', unhideable)).toBe(false);
  expect(isOwnComment('instagram', unhideable)).toBe(true);
  expect(isOwnComment('instagram', hideable)).toBe(false);
});
