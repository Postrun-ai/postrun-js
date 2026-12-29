import { focusManager } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { PostPlatform, PostVariantStatus } from '@postrun/js';

import type { PostFilters } from './live-posts';
import { usePostsInfinite } from './posts';
import { pollingWrapper } from './test-utils';

interface StoredPost {
  id: string;
  variants: { platform: PostPlatform; status: PostVariantStatus }[];
  schedule_at: string | null;
}

const NOW = new Date('2026-12-22T10:00:00Z');

let posts: StoredPost[] = [];
let requests: URL[] = [];
let refuses: (url: URL) => boolean;

const post = (
  id: string,
  status: PostVariantStatus,
  schedule_at: string | null = null,
): StoredPost => ({ id, variants: [{ platform: 'x', status }], schedule_at });

const serverSets = (id: string, status: PostVariantStatus) => {
  posts = posts.map((stored) =>
    stored.id === id ? post(id, status, stored.schedule_at) : stored,
  );
};

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  requests = [];
  refuses = () => false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      requests.push(url);
      if (refuses(url)) {
        return Response.json({ status: 403, code: 'forbidden' }, { status: 403 });
      }
      const statuses = url.searchParams.getAll('variant_status');
      const platforms = url.searchParams.getAll('platform');
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      const matching = posts.filter(({ variants }) =>
        variants.some(
          ({ platform, status }) =>
            (statuses.length === 0 || statuses.includes(status)) &&
            (platforms.length === 0 || platforms.includes(platform)),
        ),
      );
      const data = matching.slice(offset, offset + limit).map((stored) => ({
        ...stored,
        updated_at: NOW.toISOString(),
      }));
      return Response.json({
        object: 'list',
        data,
        total: matching.length,
        limit,
        offset,
        has_more: offset + data.length < matching.length,
      });
    }),
  );
});

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openList(...args: Parameters<typeof usePostsInfinite>) {
  const { result } = renderHook(() => usePostsInfinite(...args), {
    wrapper: pollingWrapper(),
  });
  await pass(10);
  return {
    list: result,
    shown: () =>
      result.current.items.map(({ id, variants }) => [
        id,
        ...variants.map(({ status }) => status),
      ]),
  };
}

test('a publishing post settles in the list with no refetch call, then polling stops', async () => {
  posts = [post('a', 'publishing')];
  const { shown } = await openList();
  expect(shown()).toEqual([['a', 'publishing']]);

  serverSets('a', 'published');
  await pass(5010);
  expect(shown()).toEqual([['a', 'published']]);

  const settled = requests.length;
  await pass(60 * 60_000);
  expect(requests).toHaveLength(settled);
});

test('a post joins and leaves status-filtered lists as it moves', async () => {
  posts = [post('a', 'scheduled', '2026-12-22T10:01:00Z')];
  const scheduled = await openList({ variant_status: ['scheduled'] });
  const published = await openList({ variant_status: ['published'] });
  expect(published.shown()).toEqual([]);

  serverSets('a', 'published');
  await pass(65_010);
  expect(scheduled.shown()).toEqual([]);
  expect(published.shown()).toEqual([['a', 'published']]);
});

test.each<[string, (PostFilters | undefined)[]]>([
  ['first', [undefined, { variant_status: ['published'] }]],
  ['last', [{ variant_status: ['published'] }, undefined]],
  [
    'last, after one whose profile is not chosen yet',
    [{ variant_status: ['published'], profile_id: undefined }, undefined],
  ],
])(
  'every list on a page moves when the list of all posts is %s',
  async (_, lists) => {
    posts = [post('a', 'publishing')];
    const { result } = renderHook(
      () => lists.map((filters) => usePostsInfinite(filters)),
      { wrapper: pollingWrapper() },
    );
    await pass(10);

    serverSets('a', 'published');
    await pass(5010);

    expect(
      result.current.map(({ items }) => items[0]?.variants[0]?.status),
    ).toEqual(['published', 'published']);
  },
);

test('leaving the page aborts a check that is still running', async () => {
  posts = [post('a', 'publishing')];
  const { unmount } = renderHook(() => usePostsInfinite(), {
    wrapper: pollingWrapper(),
  });
  await pass(10);
  const checks: AbortSignal[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(({ signal }: Request) => {
      checks.push(signal);
      return new Promise(() => {});
    }),
  );
  await pass(5000);
  expect(checks.map(({ aborted }) => aborted)).toEqual([false]);

  unmount();

  expect(checks.map(({ aborted }) => aborted)).toEqual([true]);
});

test('a scheduled post costs no request until it is due', async () => {
  posts = [post('a', 'scheduled', '2026-12-22T12:00:00Z')];
  const { shown } = await openList();
  const loaded = requests.length;

  await pass(119 * 60_000);
  expect(requests).toHaveLength(loaded);

  serverSets('a', 'publishing');
  await pass(60_000);
  expect(shown()).toEqual([['a', 'publishing']]);
});

test('a post scheduled months ahead does not overflow the browser timer', async () => {
  posts = [post('a', 'scheduled', '2027-06-01T00:00:00Z')];
  await openList();
  const loaded = requests.length;
  await pass(60 * 60_000);
  expect(requests).toHaveLength(loaded);
});

test.each<PostVariantStatus>(['held', 'approval_required'])(
  'a post that is still %s at its time is checked from then on',
  async (status) => {
    posts = [post('a', status, '2026-12-22T10:01:00Z')];
    const { shown } = await openList();

    serverSets('a', 'published');
    await pass(65_010);
    expect(shown()).toEqual([['a', 'published']]);
  },
);

test.each<PostVariantStatus>([
  'approval_required',
  'approval_rejected',
  'held',
  'unconfirmed',
])(
  'an unplanned %s post shows as published within a minute',
  async (status) => {
    posts = [post('a', status)];
    const { shown } = await openList();

    serverSets('a', 'published');
    await pass(59_000);
    expect(shown()).toEqual([['a', status]]);

    await pass(1010);
    expect(shown()).toEqual([['a', 'published']]);
  },
);

test('a list of one network refetches nothing while only another network waits', async () => {
  posts = [
    {
      id: 'a',
      variants: [
        { platform: 'x', status: 'published' },
        { platform: 'linkedin', status: 'publishing' },
      ],
      schedule_at: null,
    },
  ];
  await openList({ platform: ['x'] });
  const listReads = () =>
    requests.filter(({ searchParams }) => searchParams.has('platform')).length;
  const loaded = listReads();

  await pass(30_000);

  expect(listReads()).toBe(loaded);
});

test('a scheduled post that never goes out stops being polled', async () => {
  posts = [post('a', 'scheduled', '2026-12-22T10:01:00Z')];
  await openList();
  await pass(30 * 60_000);
  const asked = requests.length;
  await pass(60 * 60_000);
  expect(requests).toHaveLength(asked);
});

test('a poll is one request however many pages are loaded', async () => {
  posts = [post('a', 'publishing'), post('b', 'published'), post('c', 'draft')];
  const { list, shown } = await openList(undefined, { pageSize: 1 });
  act(() => list.current.loadMore());
  await pass(10);
  act(() => list.current.loadMore());
  await pass(10);
  expect(shown()).toHaveLength(3);

  const loaded = requests.length;
  await pass(20_000);
  expect(requests.length - loaded).toBe(4);
});

test('a hidden tab does not poll, and catches up when it regains focus', async () => {
  posts = [post('a', 'publishing'), post('b', 'draft')];
  const { shown } = await openList();
  act(() => focusManager.setFocused(false));
  const loaded = requests.length;

  posts = [post('a', 'published')];
  await pass(60_000);
  expect(requests).toHaveLength(loaded);

  act(() => focusManager.setFocused(true));
  await pass(10);
  expect(shown()).toEqual([['a', 'published']]);
});

test('live: false never polls', async () => {
  posts = [post('a', 'publishing')];
  const { list } = await openList(undefined, { live: false });
  await pass(60_000);
  expect(requests).toHaveLength(1);

  act(() => list.current.refetch());
  await pass(60_000);
  expect(requests).toHaveLength(2);
});

test('loadMore during a refetch keeps the refetched rows and adds the page', async () => {
  posts = [post('a', 'draft'), post('b', 'draft')];
  const { list, shown } = await openList(undefined, { pageSize: 1 });
  serverSets('a', 'published');

  act(() => list.current.refetch());
  act(() => list.current.loadMore());
  await pass(10);

  expect(shown()).toEqual([
    ['a', 'published'],
    ['b', 'draft'],
  ]);
});

test('the checks of a list stop once the API refuses them, until refetch()', async () => {
  posts = [post('a', 'publishing')];
  const { list, shown } = await openList();
  const loaded = requests.length;
  refuses = () => true;
  await pass(60_000);
  expect(requests).toHaveLength(loaded + 1);

  refuses = () => false;
  act(() => list.current.refetch());
  await pass(10);
  serverSets('a', 'published');
  await pass(5000);

  expect(shown()).toEqual([['a', 'published']]);
});

test('a list that the API starts to refuse does not stop the checks of the list beside it', async () => {
  posts = [post('a', 'publishing'), post('b', 'publishing')];
  const { result } = renderHook(
    () => [usePostsInfinite(), usePostsInfinite({ connection_id: 'gone' })],
    { wrapper: pollingWrapper() },
  );
  await pass(10);
  refuses = ({ searchParams }) => searchParams.has('connection_id');

  serverSets('a', 'published');
  await pass(5000);
  serverSets('b', 'published');
  await pass(5000);
  expect(
    result.current[0]?.items.map(({ variants }) => variants[0]?.status),
  ).toEqual(['published', 'published']);

  const settled = requests.length;
  await pass(60 * 60_000);
  expect(requests).toHaveLength(settled);
});
