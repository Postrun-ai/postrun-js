import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';

import { PostrunError } from '@postrun/js';
import type { Post, PostVariant, PostVariantStatus } from '@postrun/js';
import { postsListInfiniteQueryKey } from '@postrun/js/query';

import { useCalendar, usePost, usePostsInfinite } from './posts';
import { usePostrun } from './context';
import { pollingWrapper, recordFetch, testWrapper } from './test-utils';

function variant(status: PostVariantStatus): PostVariant {
  return {
    id: 'pv_1',
    object: 'post_variant',
    platform: 'x',
    settings: {},
    post_type: 'text',
    connection_id: 'conn_1',
    body: 'hi',
    status,
    approved_at: null,
    result: null,
    error: null,
    warnings: [],
    platform_status: null,
    supported_actions: [],
    media: [],
  };
}

const post = (...statuses: PostVariantStatus[]): Post => ({
  id: 'post_1',
  object: 'post',
  profile_id: 'prof_1',
  external_id: null,
  schedule_at: '2026-06-20T14:00:00Z',
  publish_strategy: 'independent',
  tags: [],
  notes: null,
  metadata: {},
  variants: statuses.map(variant),
  created_at: '2026-06-15T00:00:00Z',
  updated_at: '2026-06-15T00:00:00Z',
});

const POST = post('scheduled');

const LIST = {
  object: 'list',
  data: [POST],
  total: 1,
  limit: 20,
  offset: 0,
  has_more: false,
};

afterEach(() => vi.unstubAllGlobals());

test('useCalendar forwards the date range + multi-status filters to the request', async () => {
  const calls = recordFetch(LIST);
  renderHook(
    () =>
      useCalendar({
        profile_id: 'prof_1',
        scheduled_after: '2026-06-01T00:00:00Z',
        scheduled_before: '2026-06-30T23:59:59Z',
        variant_status: ['scheduled', 'failed'],
      }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(calls).toHaveLength(1));
  const url = new URL(calls[0]!.url);
  expect(url.pathname).toMatch(/\/posts$/);
  expect(url.searchParams.get('profile_id')).toBe('prof_1');
  expect(url.searchParams.get('scheduled_after')).toBe('2026-06-01T00:00:00Z');
  expect(url.searchParams.get('scheduled_before')).toBe('2026-06-30T23:59:59Z');
  expect(url.searchParams.getAll('variant_status')).toEqual([
    'scheduled',
    'failed',
  ]);
});

test('useCalendar forwards the channel, tag and sort filters', async () => {
  const calls = recordFetch(LIST);
  renderHook(
    () =>
      useCalendar({
        platform: ['x', 'linkedin'],
        connection_id: 'conn_1',
        tag: 'launch',
        sort: 'schedule_at',
        order: 'asc',
      }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(calls).toHaveLength(1));
  const url = new URL(calls[0]!.url);
  expect(url.searchParams.getAll('platform')).toEqual(['x', 'linkedin']);
  expect(url.searchParams.get('connection_id')).toBe('conn_1');
  expect(url.searchParams.get('tag')).toBe('launch');
  expect(url.searchParams.get('sort')).toBe('schedule_at');
  expect(url.searchParams.get('order')).toBe('asc');
});

test('useCalendar returns the typed list and forwards a lone status value', async () => {
  const calls = recordFetch(LIST);
  const { result } = renderHook(
    () => useCalendar({ variant_status: ['scheduled'] }),
    {
      wrapper: testWrapper(),
    },
  );

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toEqual(LIST);
  expect(new URL(calls[0]!.url).searchParams.getAll('variant_status')).toEqual([
    'scheduled',
  ]);
});

test('useCalendar surfaces a typed PostrunError instead of throwing', async () => {
  recordFetch(
    { code: 'invalid_request', title: 'Bad request', status: 400 },
    400,
  );
  const { result } = renderHook(
    () => useCalendar({ scheduled_after: 'not-a-date' }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.error).toBeInstanceOf(PostrunError);
});

test('usePost returns a single post by id', async () => {
  const calls = recordFetch(POST);
  const { result } = renderHook(() => usePost('post_1'), {
    wrapper: testWrapper(),
  });

  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toEqual(POST);
  expect(new URL(calls[0]!.url).pathname).toMatch(/\/posts\/post_1$/);
});

test('the load-more list is cached under the generated key for its filters, whatever the page size', async () => {
  const calls = recordFetch(LIST);
  const filters = { profile_id: 'prof_1' };
  const { result } = renderHook(
    () => ({
      feed: usePostsInfinite(filters, { live: false, pageSize: 5 }),
      sdk: usePostrun(),
    }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.feed.items).toHaveLength(1));
  const { client, queryClient } = result.current.sdk;

  const cached = queryClient.getQueryData<{ pages: { data: unknown[] }[] }>(
    postsListInfiniteQueryKey({ client, query: filters }),
  );

  expect(cached?.pages[0]?.data).toHaveLength(1);
  expect(new URL(calls[0]!.url).searchParams.get('limit')).toBe('5');
});

test('a post with no id yet sends no request', async () => {
  const calls = recordFetch(POST);
  renderHook(() => usePost(''), { wrapper: testWrapper() });

  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  expect(calls).toEqual([]);
});

describe('live polling', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  /** Answers each request with the next body, and then with the last one. */
  function answerInTurn(...bodies: unknown[]) {
    const fetch = vi.fn(async (_request: Request) =>
      Response.json(bodies.length > 1 ? bodies.shift() : bodies[0]),
    );
    vi.stubGlobal('fetch', fetch);
    return fetch;
  }

  const inMinutes = (minutes: number) =>
    new Date(Date.now() + minutes * 60_000).toISOString();

  const HOOKS = {
    usePost: {
      open: (live?: boolean) => usePost('post_1', { live }),
      body: (shown: Post): unknown => shown,
    },
    useCalendar: {
      open: (live?: boolean) => useCalendar(undefined, { live }),
      body: (shown: Post): unknown => ({
        ...LIST,
        data: [post('draft'), shown],
      }),
    },
  };

  describe.each(Object.entries(HOOKS))('%s', (_name, { open, body }) => {
    it.each<[PostVariantStatus, number | null]>([
      ['publishing', 5000],
      ['waiting_for_media', 5000],
      ['approval_required', 60_000],
      ['approval_rejected', 60_000],
      ['held', 60_000],
      ['unconfirmed', 60_000],
      ['scheduled', null],
      ['draft', null],
      ['published', null],
      ['failed', null],
    ])('checks an unplanned %s variant every %s ms', async (status, every) => {
      const shown = { ...post('published', status), schedule_at: null };
      const fetch = answerInTurn(body(shown));
      renderHook(() => open(), { wrapper: pollingWrapper() });

      await pass((every ?? 60 * 60_000) - 1);
      expect(fetch).toHaveBeenCalledTimes(1);

      await pass(1 + (every ?? 0));
      expect(fetch).toHaveBeenCalledTimes(every === null ? 1 : 3);
    });

    it.each<[PostVariantStatus, number, number]>([
      ['scheduled', 120, 120],
      ['approval_required', 120, 1],
      ['approval_required', 0.5, 0.5],
      ['held', 0.5, 0.5],
    ])(
      'checks a %s post planned in %d minutes after %d, and stops once it is out',
      async (status, planned, checked) => {
        const waiting = { ...post(status), schedule_at: inMinutes(planned) };
        const fetch = answerInTurn(body(waiting), body(post('published')));
        renderHook(() => open(), { wrapper: pollingWrapper() });

        await pass(checked * 60_000 - 1);
        expect(fetch).toHaveBeenCalledTimes(1);

        await pass(1);
        expect(fetch).toHaveBeenCalledTimes(2);

        await pass(60 * 60_000);
        expect(fetch).toHaveBeenCalledTimes(2);
      },
    );

    it('never polls with live: false', async () => {
      const fetch = answerInTurn(body(post('publishing')));
      renderHook(() => open(false), { wrapper: pollingWrapper() });
      await pass(60_000);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['stops after a new token and', 401, 3],
      ['stops after', 403, 2],
      ['stops after', 404, 2],
      ['keeps checking after', 429, 13],
      ['keeps checking after', 500, 13],
      ['keeps checking after a cut-off answer with', 200, 13],
    ])('%s a %d', async (_, status, reads) => {
      const fetch = vi
        .fn(
          async () =>
            new Response('{', {
              status,
              headers: { 'content-type': 'application/json' },
            }),
        )
        .mockResolvedValueOnce(Response.json(body(post('publishing'))));
      vi.stubGlobal('fetch', fetch);
      renderHook(() => open(), { wrapper: pollingWrapper() });

      await pass(60_000);

      expect(fetch).toHaveBeenCalledTimes(reads);
    });
  });
});
