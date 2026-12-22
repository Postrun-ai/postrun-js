import { focusManager } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { PostStatus } from '@postrun/js';

import { usePostsInfinite } from './posts';
import { pollingWrapper } from './test-utils';

interface StoredPost {
  id: string;
  status: PostStatus;
  schedule_at: string | null;
}

const NOW = new Date('2026-12-22T10:00:00Z');

let posts: StoredPost[] = [];
let requests: URL[] = [];

const post = (
  id: string,
  status: PostStatus,
  schedule_at: string | null = null,
): StoredPost => ({ id, status, schedule_at });

const serverSets = (id: string, status: PostStatus) => {
  posts = posts.map((stored) =>
    stored.id === id ? { ...stored, status } : stored,
  );
};

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  requests = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      requests.push(url);
      const status = url.searchParams.getAll('status');
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      const matching = posts.filter(
        (stored) => status.length === 0 || status.includes(stored.status),
      );
      const data = matching.slice(offset, offset + limit).map((stored) => ({
        ...stored,
        updated_at: NOW.toISOString(),
        variants: [{ status: stored.status }],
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
    shown: () => result.current.items.map(({ id, status }) => [id, status]),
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
  const scheduled = await openList({ status: ['scheduled'] });
  const published = await openList({ status: ['published'] });
  expect(published.shown()).toEqual([]);

  serverSets('a', 'published');
  await pass(65_010);
  expect(scheduled.shown()).toEqual([]);
  expect(published.shown()).toEqual([['a', 'published']]);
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
  await openList(undefined, { live: false });
  await pass(60_000);
  expect(requests).toHaveLength(1);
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
