import { onlineManager, QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test, vi } from 'vitest';

import { PostrunNetworkError } from '@postrun/js';
import type { PostComment, StoredCommentWrite } from '@postrun/js';
import {
  variantsCreateCommentMutation,
  variantsListCommentWritesOptions,
} from '@postrun/js/query';

import {
  isOwnComment,
  useComments,
  useCreateComment,
  useDeleteComment,
  useUpdateComment,
} from './comments';
import { PostrunProvider } from './context';
import { usePostrunMutation, usePostrunQuery } from './query';
import { testWrapper } from './test-utils';

const useCommentWrites = (variantId: string) =>
  usePostrunQuery((client) =>
    variantsListCommentWritesOptions({ client, path: { id: variantId } }),
  );

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const VARIANT_ID = 'pv_1';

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
      comments: useComments(VARIANT_ID, { pageSize }),
      create: useCreateComment(VARIANT_ID),
      update: useUpdateComment(VARIANT_ID),
      remove: useDeleteComment(VARIANT_ID),
    }),
    { wrapper },
  );
}

/** Opens the replies to comment `a`. */
const renderReplies = (wrapper: ReturnType<typeof testWrapper>) =>
  renderHook(() => useComments(VARIANT_ID, { parentId: 'a' }), { wrapper });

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
  expect(reads[0]?.pathname).toMatch(/\/variants\/pv_1\/comments$/);
  expect(reads.map((url) => url.searchParams.get('cursor'))).toEqual([
    null,
    '2',
  ]);
});

test('items stays the same array across renders, before and after loading', async () => {
  serve({ post: [comment('a')] });
  const { result, rerender } = renderComments();
  const itemsOfTwoRenders = () => {
    const { items } = result.current.comments;
    rerender();
    return [items, result.current.comments.items];
  };

  const [none, stillNone] = itemsOfTwoRenders();
  expect(none).toEqual([]);
  expect(stillNone).toBe(none);

  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a']));
  const [loaded, stillLoaded] = itemsOfTwoRenders();
  expect(stillLoaded).toBe(loaded);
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

test('a double click comments once, and deletes once', async () => {
  const { writes } = serve(
    { post: [comment('a', { reply_count: 1 })], a: [comment('r', { parent_id: 'a' })] },
    () => ({ ...comment('new', { parent_id: 'a' }), dry_run: false }),
    () => ({ object: 'comment', id: 'r', deleted: true, dry_run: false }),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  const { result: replies } = renderReplies(wrapper);
  await waitFor(() => expect(result.current.comments.items).toHaveLength(1));
  await waitFor(() => expect(ids(replies.current)).toEqual(['r']));
  const twice = (write: () => Promise<unknown>) =>
    act(async () => {
      await Promise.all([write(), write()]);
      await settle();
    });

  await twice(() =>
    result.current.create.mutateAsync({ text: 'new', parentId: 'a' }),
  );
  expect(writes).toHaveLength(1);
  expect(ids(replies.current)).toEqual(['new', 'r']);
  expect(result.current.comments.items[0]?.reply_count).toBe(2);

  await twice(() => result.current.remove.mutateAsync('r'));
  expect(writes).toHaveLength(2);
  expect(ids(replies.current)).toEqual(['new']);
  expect(result.current.comments.items[0]?.reply_count).toBe(1);
});

test('retrying a YouTube edit whose response was lost keeps its Idempotency-Key', async () => {
  const { writes } = serve({}, lost, () => commentWrite('edit', 'a'));
  const { result } = renderComments();
  const edit = { commentId: 'a', text: 'new' };

  await act(async () => {
    await result.current.update.mutateAsync(edit).catch(() => undefined);
    await result.current.update.mutateAsync(edit);
  });

  const keys = writes.map((call) => call.headers.get('Idempotency-Key'));
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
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

test('a comment that may be live is not sent again by a queryClient that retries mutations', async () => {
  const { writes } = serve(
    {},
    () => failed('comment_failed'),
    () => failed('comment_failed'),
  );
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: 2, retryDelay: 0 } },
  });
  const { result } = renderHook(
    () => ({
      hook: useCreateComment(VARIANT_ID),
      generated: usePostrunMutation((client) =>
        variantsCreateCommentMutation({ client }),
      ),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <PostrunProvider getToken={() => 'tok'} queryClient={queryClient}>
          {children}
        </PostrunProvider>
      ),
    },
  );
  const { hook, generated } = result.current;

  const path = { id: VARIANT_ID };

  await act(async () => {
    await hook.mutateAsync({ text: 'a' }).catch(() => undefined);
    await generated
      .mutateAsync({ path, body: { text: 'b' } })
      .catch(() => undefined);
  });

  expect(writes).toHaveLength(2);
});

test('the same text on another variant is not a retry of a lost comment', async () => {
  const { writes } = serve({}, lost, () => ({
    ...comment('new'),
    dry_run: false,
  }));
  const { result, rerender } = renderHook(
    (variantId: string) => useCreateComment(variantId),
    { wrapper: testWrapper(), initialProps: 'pv_1' },
  );

  await act(async () => {
    await result.current.mutateAsync({ text: 'new' }).catch(() => undefined);
  });
  rerender('pv_2');
  await act(() => result.current.mutateAsync({ text: 'new' }));

  const keys = writes.map((call) => call.headers.get('Idempotency-Key'));
  expect(new Set(keys).size).toBe(2);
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
  const keys = writes.map((call) => call.headers.get('Idempotency-Key'));
  expect(new Set(keys).size).toBe(3);
});

function commentWrite(
  action: StoredCommentWrite['action'],
  commentId: string | null = null,
): StoredCommentWrite {
  return {
    object: 'comment_write',
    id: `cw_${action}`,
    post_id: 'post_1',
    variant_id: VARIANT_ID,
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

test('YouTube: a comment write rereads the waiting writes, and no comment', async () => {
  const { reads } = serve(
    { post: [comment('a')] },
    () => commentWrite('create'),
    () => commentWrite('edit', 'a'),
    () => commentWrite('delete', 'a'),
  );
  const wrapper = testWrapper();
  const { result } = renderComments(undefined, wrapper);
  renderHook(() => useCommentWrites(VARIANT_ID), { wrapper });
  const readsOf = (path: string) =>
    reads.filter(({ pathname }) => pathname.endsWith(path)).length;
  await waitFor(() => expect(ids(result.current.comments)).toEqual(['a']));
  await waitFor(() => expect(readsOf('/comment-writes')).toBe(1));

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
    expect(readsOf('/comment-writes')).toBe(index + 2);
    expect(readsOf('/comments')).toBe(1);
  }
});

type Writes = ReturnType<typeof renderComments>['result']['current'];

const WRITES: [string, (writes: Writes) => Promise<unknown>][] = [
  ['create', ({ create }) => create.mutateAsync({ text: 'new' })],
  ['edit', ({ update }) => update.mutateAsync({ commentId: 'a', text: 'new' })],
  ['delete', ({ remove }) => remove.mutateAsync('a')],
];

test.each(WRITES)(
  'YouTube: a second %s click while the waiting writes are reread asks the owner once',
  async (_, write) => {
    const answer = () => commentWrite('edit', 'a');
    const { reads, writes, hold } = serve({}, answer, answer);
    const wrapper = testWrapper();
    const { result } = renderComments(undefined, wrapper);
    const { result: waiting } = renderHook(() => useCommentWrites(VARIANT_ID), {
      wrapper,
    });
    await waitFor(() => expect(waiting.current.isSuccess).toBe(true));
    const release = hold('post');
    reads.length = 0;

    await act(async () => {
      const first = write(result.current);
      await vi.waitFor(() => expect(reads).toHaveLength(1));
      const second = write(result.current);
      await settle();
      release();
      await Promise.all([first, second]);
    });

    expect(writes).toHaveLength(1);
  },
);

test.each(WRITES)(
  'an offline %s fails at once, and keeps its Idempotency-Key when its dialog closes and opens',
  async (_, write) => {
    const { writes } = serve({}, lost, () => commentWrite('edit', 'a'));
    const wrapper = testWrapper();
    const closed = renderComments(undefined, wrapper);
    await waitFor(() =>
      expect(closed.result.current.comments.isLoading).toBe(false),
    );
    onlineManager.setOnline(false);
    await act(() =>
      expect(write(closed.result.current)).rejects.toBeInstanceOf(
        PostrunNetworkError,
      ),
    );
    closed.unmount();
    act(() => onlineManager.setOnline(true));

    const { result } = renderComments(undefined, wrapper);
    await act(() => write(result.current));

    const keys = writes.map((call) => call.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  },
);

test.each([
  ['facebook_page', 'edit', true],
  ['facebook_page', 'delete', false],
  ['youtube', 'edit', true],
  ['youtube', 'hide', false],
  ['instagram', 'delete', true],
  ['instagram', 'hide', false],
] as const)(
  'on %s, a comment that offers %s is own: %s',
  (platform, action, own) => {
    const listed = comment('a', { supported_actions: ['reply', action] });
    expect(isOwnComment(platform, listed)).toBe(own);
  },
);
