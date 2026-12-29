import { onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { PostrunError, PostrunNetworkError } from '@postrun/js';
import {
  approvalLinksCreateMutation,
  approvalLinksListItemsOptions,
  connectionsDeleteMutation,
  connectionsListByProfileOptions,
  connectionsSelectMutation,
  linksDisconnectMutation,
  mediaAbortMutation,
  mediaDeleteMutation,
  mediaListOptions,
  mediaUpdateMutation,
  postsCreateMutation,
  postsGetOptions,
  postsListOptions,
  postsUpdateMutation,
  profilesDeleteMutation,
  variantsCreateCommentMutation,
  variantsEditMutation,
  variantsListCommentsOptions,
  variantsListCommentWritesOptions,
  variantsUnpublishMutation,
  variantsUpdateCommentWriteMutation,
  variantsWithdrawCommentWriteMutation,
} from '@postrun/js/query';

import { usePostrunMutation, usePostrunQuery } from './query';
import { testWrapper } from './test-utils';

afterEach(() => {
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

const problem = (status: number, code: string) => () =>
  Response.json({ status, code }, { status });

const ok = () => Response.json({});

function lost(): never {
  throw new TypeError('Failed to fetch');
}

/** Answers writes in turn, and every read with an empty object. */
function serve(...answers: (() => Response)[]) {
  const reads: string[] = [];
  const writes: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method === 'GET') {
        reads.push(new URL(request.url).pathname.replace('/v1', ''));
        return ok();
      }
      writes.push(request.clone());
      return (answers.shift() ?? ok)();
    }),
  );
  return {
    reads,
    writes,
    keys: () => writes.map(({ headers }) => headers.get('Idempotency-Key')),
  };
}

const useCreatePost = () =>
  usePostrunMutation((client) => postsCreateMutation({ client }));

const useEditVariant = () =>
  usePostrunMutation((client) => variantsEditMutation({ client }));

const NEW_POST = {
  body: { profile_id: 'prof_1', publish: 'now' as const, variants: [] },
};

const titled = (title: string, id = 'pv_1') => ({
  path: { id },
  body: { settings: { title } },
});

test.each([
  ['its response was lost', lost],
  ['Postrun failed', problem(502, 'edit_failed')],
  ['it is rate limited', problem(429, 'rate_limited')],
  ['the token lacks a scope', problem(403, 'forbidden')],
  [
    'the first is still running',
    problem(409, 'idempotency_request_in_progress'),
  ],
])(
  'sending a write again when %s keeps its Idempotency-Key',
  async (_, first) => {
    const { keys } = serve(first);
    const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });

    await act(async () => {
      await result.current.mutateAsync(NEW_POST).catch(() => undefined);
      await result.current.mutateAsync(NEW_POST);
    });

    expect(keys()[0]).toBeTruthy();
    expect(keys()[1]).toBe(keys()[0]);
  },
);

test.each([
  ['headers of its own', { headers: { 'X-Trace': 'a' } }],
  ['headers left undefined', { headers: undefined }],
  ['a key left undefined', { headers: { 'Idempotency-Key': undefined } }],
  [
    'a lower-case key left undefined',
    { headers: { 'idempotency-key': undefined } },
  ],
])('a write with %s still gets an Idempotency-Key', async (_, headers) => {
  const { keys } = serve(lost);
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });
  const write = { ...NEW_POST, ...headers };

  await act(async () => {
    await result.current.mutateAsync(write).catch(() => undefined);
    await result.current.mutateAsync(write);
  });

  expect(keys()[0]).toBeTruthy();
  expect(keys()[1]).toBe(keys()[0]);
});

test.each<[string, (key: string) => HeadersInit]>([
  ['an object', (key) => ({ 'Idempotency-Key': key })],
  ['a lower-case object', (key) => ({ 'idempotency-key': key })],
  ['Headers', (key) => new Headers({ 'Idempotency-Key': key })],
  ['a list of pairs', (key) => [['Idempotency-Key', key]]],
])('the same post twice with keys of your own in %s is two posts', async (_, own) => {
  const { keys } = serve();
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });

  await act(() =>
    Promise.all(
      ['a', 'b'].map((key) =>
        result.current.mutateAsync({ ...NEW_POST, headers: own(key) }),
      ),
    ),
  );

  expect(keys()).toEqual(['a', 'b']);
});

test('the same write built in another property order is still a retry', async () => {
  const { keys } = serve(lost);
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });
  const { variants, publish, profile_id } = NEW_POST.body;

  await act(async () => {
    await result.current.mutateAsync(NEW_POST).catch(() => undefined);
    await result.current.mutateAsync({
      body: { variants, publish, profile_id },
    });
  });

  expect(keys()[1]).toBe(keys()[0]);
});

test('a write after an answer, a refusal, or with other input gets a new Idempotency-Key', async () => {
  const { keys } = serve(
    ok,
    problem(422, 'validation_failed'),
    problem(404, 'not_found'),
    lost,
  );
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });

  await act(async () => {
    await result.current.mutateAsync(NEW_POST);
    await result.current.mutateAsync(NEW_POST).catch(() => undefined);
    await result.current.mutateAsync(NEW_POST).catch(() => undefined);
    await result.current.mutateAsync(NEW_POST).catch(() => undefined);
    await result.current.mutateAsync({
      body: { ...NEW_POST.body, notes: 'b' },
    });
  });

  expect(new Set(keys()).size).toBe(5);
});

test('a double click sends one write, and both clicks get its answer', async () => {
  const { writes } = serve(() => Response.json({ id: 'post_1' }));
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });

  const answers = await act(() =>
    Promise.all([
      result.current.mutateAsync(NEW_POST),
      result.current.mutateAsync(NEW_POST),
    ]),
  );

  expect(writes).toHaveLength(1);
  expect(answers).toEqual([{ id: 'post_1' }, { id: 'post_1' }]);
  expect(result.current.error).toBeNull();
});

/** Opens the dialog that creates a post, in an app that stays open. */
const openDialog = (wrapper: ReturnType<typeof testWrapper>) =>
  renderHook(useCreatePost, { wrapper });

test.each([
  ['got no answer', () => undefined, lost],
  ['was clicked offline', () => onlineManager.setOnline(false), lost],
])(
  'a write that %s keeps its Idempotency-Key when its dialog closes and opens',
  async (_, before, first) => {
    const { keys } = serve(first);
    const wrapper = testWrapper();
    before();
    const closed = openDialog(wrapper);
    act(() => closed.result.current.mutate(NEW_POST));
    await waitFor(() => expect(closed.result.current.isError).toBe(true));
    closed.unmount();
    act(() => onlineManager.setOnline(true));

    const { result } = openDialog(wrapper);
    await act(() => result.current.mutateAsync(NEW_POST));

    expect(keys()).toHaveLength(2);
    expect(keys()[1]).toBe(keys()[0]);
  },
);

test('a write that got its answer in a closed dialog is new in the next one', async () => {
  const { keys } = serve();
  const wrapper = testWrapper();
  const closed = openDialog(wrapper);
  await act(() => closed.result.current.mutateAsync(NEW_POST));
  closed.unmount();

  const { result } = openDialog(wrapper);
  await act(() => result.current.mutateAsync(NEW_POST));

  expect(new Set(keys()).size).toBe(2);
});

test.each([
  ['a dialog closed and opened again', true],
  ['two components', false],
])('%s share a write that is still running', async (_, closes) => {
  const { writes } = serve(() => Response.json({ id: 'post_1' }));
  const wrapper = testWrapper();
  const first = openDialog(wrapper);
  act(() => first.result.current.mutate(NEW_POST));
  if (closes) first.unmount();

  const { result } = openDialog(wrapper);
  const answer = await act(() => result.current.mutateAsync(NEW_POST));

  expect(answer).toEqual({ id: 'post_1' });
  expect(writes).toHaveLength(1);
});

test('two different writes with the same input never share a key or an answer', async () => {
  const { writes, keys } = serve();
  const { result } = renderHook(
    () => [
      usePostrunMutation((client) => mediaDeleteMutation({ client })),
      usePostrunMutation((client) => mediaAbortMutation({ client })),
    ],
    { wrapper: testWrapper() },
  );

  await act(() =>
    Promise.all(
      result.current.map(({ mutateAsync }) =>
        mutateAsync({ path: { id: 'med_1' } }),
      ),
    ),
  );

  expect(writes).toHaveLength(2);
  expect(new Set(keys()).size).toBe(2);
});

test('writes of your own with the same input each run', async () => {
  const names: string[] = [];
  const useOwn = (name: string) =>
    usePostrunMutation(() => ({
      mutationFn: async (_input: { path: string }) => names.push(name),
    }));
  const { result } = renderHook(() => [useOwn('a'), useOwn('b')], {
    wrapper: testWrapper(),
  });

  await act(() =>
    Promise.all(
      result.current.map(({ mutateAsync }) => mutateAsync({ path: 'x' })),
    ),
  );

  expect(names).toEqual(['a', 'b']);
});

test('a click while offline fails at once, and never posts later by itself', async () => {
  const { writes } = serve(lost);
  const { result } = renderHook(useCreatePost, { wrapper: testWrapper() });
  onlineManager.setOnline(false);

  act(() => result.current.mutate(NEW_POST));
  await waitFor(() =>
    expect(result.current.error).toBeInstanceOf(PostrunNetworkError),
  );
  await act(async () => {
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  expect(writes).toHaveLength(1);
});

test('a click after the connection dropped does not freeze the page once it is back', async () => {
  let writes = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async ({ method }: Request) => {
      if (method === 'POST') {
        writes += 1;
        setTimeout(() => onlineManager.setOnline(false));
        return ok();
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
      return onlineManager.isOnline() ? ok() : lost();
    }),
  );
  const { result } = renderHook(
    () => ({
      page: usePostrunQuery((client) =>
        postsGetOptions({ client, path: { id: 'post_1' } }),
      ),
      create: useCreatePost(),
    }),
    { wrapper: testWrapper(3) },
  );
  await waitFor(() => expect(result.current.page.isSuccess).toBe(true));

  act(() => result.current.create.mutate(NEW_POST));
  await waitFor(() => expect(result.current.page.isPaused).toBe(true));
  act(() => result.current.create.mutate(NEW_POST));
  act(() => onlineManager.setOnline(true));

  await waitFor(() => expect(result.current.create.isSuccess).toBe(true));
  expect(result.current.page.fetchStatus).toBe('idle');
  expect(writes).toBe(1);
});

test('an edit stays safe to retry when an older edit finishes after it was sent', async () => {
  const { keys } = serve(ok, lost, ok);
  const { result } = renderHook(useEditVariant, { wrapper: testWrapper() });

  await act(async () => {
    await Promise.allSettled([
      result.current.mutateAsync(titled('A')),
      result.current.mutateAsync(titled('B')),
    ]);
    await result.current.mutateAsync(titled('B'));
  });

  expect(keys()).toHaveLength(3);
  expect(keys()[2]).toBe(keys()[1]);
});

test('an edit made again after a newer edit is not a retry of the first', async () => {
  const { keys } = serve(lost, ok, ok);
  const { result } = renderHook(useEditVariant, { wrapper: testWrapper() });

  await act(async () => {
    await result.current.mutateAsync(titled('A')).catch(() => undefined);
    await result.current.mutateAsync(titled('B'));
    await result.current.mutateAsync(titled('A'));
  });

  expect(new Set(keys()).size).toBe(3);
});

test('an edit of another variant leaves a lost edit safe to retry', async () => {
  const { keys } = serve(lost, ok, ok);
  const { result } = renderHook(useEditVariant, { wrapper: testWrapper() });

  await act(async () => {
    await result.current.mutateAsync(titled('A')).catch(() => undefined);
    await result.current.mutateAsync(titled('A', 'pv_2'));
    await result.current.mutateAsync(titled('A'));
  });

  expect(keys()[2]).toBe(keys()[0]);
});

test('a refused write gives a PostrunError with its code', async () => {
  serve(problem(409, 'variant_may_be_live'));
  const { result } = renderHook(
    () => usePostrunMutation((client) => postsUpdateMutation({ client })),
    { wrapper: testWrapper() },
  );

  act(() => result.current.mutate({ path: { id: 'post_1' }, body: {} }));

  await waitFor(() =>
    expect(result.current.error).toBeInstanceOf(PostrunError),
  );
  expect(result.current.error).toMatchObject({ code: 'variant_may_be_live' });
});

test('when a write succeeds, the page already shows it', async () => {
  let notes = 'old';
  vi.stubGlobal(
    'fetch',
    vi.fn(async ({ method }: Request) => {
      if (method === 'PATCH') notes = 'new';
      const answer = Response.json({ notes });
      await new Promise((resolve) => setTimeout(resolve, 20));
      return answer;
    }),
  );
  const shown: string[] = [];
  const { result } = renderHook(
    () => {
      const page = usePostrunQuery((client) =>
        postsGetOptions({ client, path: { id: 'post_1' } }),
      );
      const edit = usePostrunMutation((client) =>
        postsUpdateMutation({ client }),
      );
      shown.push(`${edit.status}: ${page.data?.notes}`);
      return { page, edit };
    },
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.page.data?.notes).toBe('old'));

  act(() =>
    result.current.edit.mutate({
      path: { id: 'post_1' },
      body: { notes: 'new' },
    }),
  );
  await waitFor(() => expect(shown).toContain('success: new'));

  expect(shown).not.toContain('success: old');
});

const useReads = () => [
  usePostrunQuery((client) => postsListOptions({ client })),
  usePostrunQuery((client) =>
    postsGetOptions({ client, path: { id: 'post_1' } }),
  ),
  usePostrunQuery((client) =>
    variantsListCommentsOptions({ client, path: { id: 'pv_1' } }),
  ),
  usePostrunQuery((client) =>
    variantsListCommentWritesOptions({ client, path: { id: 'pv_1' } }),
  ),
  usePostrunQuery((client) => approvalLinksListItemsOptions({ client })),
  usePostrunQuery((client) =>
    connectionsListByProfileOptions({ client, path: { id: 'prof_1' } }),
  ),
  usePostrunQuery((client) => mediaListOptions({ client })),
];

const POSTS = ['/posts', '/posts/post_1'];
const COMMENTS = ['/variants/pv_1/comments'];
const COMMENT_WRITES = ['/variants/pv_1/comment-writes'];
const APPROVALS = ['/approval-items'];
const CONNECTIONS = ['/profiles/prof_1/connections'];

const useUnpublish = () => {
  const { mutateAsync } = usePostrunMutation((client) =>
    variantsUnpublishMutation({ client }),
  );
  return () => mutateAsync({ path: { id: 'pv_1' } });
};

const useComment = () => {
  const { mutateAsync } = usePostrunMutation((client) =>
    variantsCreateCommentMutation({ client }),
  );
  return () => mutateAsync({ path: { id: 'pv_1' }, body: { text: 'new' } });
};

const useWithdraw = () => {
  const { mutateAsync } = usePostrunMutation((client) =>
    variantsWithdrawCommentWriteMutation({ client }),
  );
  return () => mutateAsync({ path: { id: 'pv_1', write_id: 'cw_1' } });
};

const waiting = () => Response.json({ object: 'comment_write' });

test.each([
  ['a post write', useUnpublish, ok, [...POSTS, ...APPROVALS]],
  [
    'a write whose response was lost',
    useUnpublish,
    lost,
    [...POSTS, ...APPROVALS],
  ],
  [
    'a comment',
    useComment,
    () => Response.json({ object: 'comment' }),
    [...COMMENTS, ...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a comment that waits for the YouTube channel owner',
    useComment,
    waiting,
    [...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a withdrawn comment write',
    useWithdraw,
    waiting,
    [...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a withdrawal whose response was lost',
    useWithdraw,
    lost,
    [...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a changed comment write',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        variantsUpdateCommentWriteMutation({ client }),
      );
      return () =>
        mutateAsync({
          path: { id: 'pv_1', write_id: 'cw_1' },
          body: { text: 'new' },
        });
    },
    waiting,
    [...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'an approval link',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        approvalLinksCreateMutation({ client }),
      );
      return () => mutateAsync({ body: { item_ids: ['pv_1'] } });
    },
    ok,
    [...POSTS, ...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'an account choice',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        connectionsSelectMutation({ client }),
      );
      return () =>
        mutateAsync({
          path: { id: 'conn_1' },
          body: { external_account_id: 'acc_1' },
        });
    },
    ok,
    [...CONNECTIONS, ...POSTS, ...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a deleted connection',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        connectionsDeleteMutation({ client }),
      );
      return () => mutateAsync({ path: { id: 'conn_1' } });
    },
    ok,
    [...CONNECTIONS, ...POSTS, ...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a connection deleted through a link',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        linksDisconnectMutation({ client }),
      );
      return () =>
        mutateAsync({
          path: { id: 'link_1' },
          body: { connection_id: 'conn_1' },
        });
    },
    ok,
    [...CONNECTIONS, ...POSTS, ...COMMENT_WRITES, ...APPROVALS],
  ],
  [
    'a changed alt text',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        mediaUpdateMutation({ client }),
      );
      return () =>
        mutateAsync({ path: { id: 'med_1' }, body: { alt_text: 'new' } });
    },
    ok,
    ['/media', ...POSTS],
  ],
  [
    'a deleted profile',
    () => {
      const { mutateAsync } = usePostrunMutation((client) =>
        profilesDeleteMutation({ client }),
      );
      return () => mutateAsync({ path: { id: 'prof_1' } });
    },
    ok,
    [...CONNECTIONS, ...POSTS, ...APPROVALS, '/media'],
  ],
])(
  '%s refetches only the reads it can change',
  async (_, useWrite, answer, refetched) => {
    const { reads } = serve(answer);
    const { result } = renderHook(
      () => ({ write: useWrite(), reads: useReads() }),
      { wrapper: testWrapper() },
    );
    await waitFor(() =>
      expect(result.current.reads.every(({ isSuccess }) => isSuccess)).toBe(
        true,
      ),
    );
    reads.length = 0;

    await act(async () => {
      await result.current.write().catch(() => undefined);
    });

    await waitFor(() => expect(reads).toHaveLength(refetched.length));
    expect(new Set(reads)).toEqual(new Set(refetched));
  },
);

test('the options’ own onSettled still runs', async () => {
  serve();
  const onSettled = vi.fn();
  const { result } = renderHook(
    () =>
      usePostrunMutation((client) => ({
        ...postsCreateMutation({ client }),
        onSettled,
      })),
    { wrapper: testWrapper() },
  );

  await act(() => result.current.mutateAsync(NEW_POST));

  expect(onSettled).toHaveBeenCalledTimes(1);
});
