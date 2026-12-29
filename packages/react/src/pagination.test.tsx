import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PostrunError } from '@postrun/js';
import type { Connection, MediaListData } from '@postrun/js';
import {
  connectionsListByProfileInfiniteOptions,
  mediaListInfiniteOptions,
  youtubeListCategoriesInfiniteOptions,
} from '@postrun/js/query';

import { usePostrun } from './context';
import { useInfiniteList } from './infinite-list';
import { usePostsInfinite } from './posts';
import { testWrapper } from './test-utils';

afterEach(() => vi.unstubAllGlobals());

function useMediaLibrary(query: MediaListData['query'], pageSize: number) {
  const { client } = usePostrun();
  return useInfiniteList(mediaListInfiniteOptions({ client, query }), {
    pageSize,
  });
}

/** A list-envelope page, shaped like every Postrun list endpoint returns. */
function page(offset: number, limit: number, ids: readonly string[], total: number) {
  const data = ids.slice(offset, offset + limit).map((id) => ({ id, variants: [] }));
  return {
    object: 'list',
    data,
    total,
    limit,
    offset,
    has_more: offset + data.length < total,
  };
}

/** Stub fetch, returning the envelope page selected by the request's `offset`. */
function pagedFetch(ids: readonly string[]) {
  const calls: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      const params = new URL(request.url).searchParams;
      const offset = Number(params.get('offset') ?? '0');
      const limit = Number(params.get('limit') ?? '20');
      return new Response(JSON.stringify(page(offset, limit, ids, ids.length)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return calls;
}

/** Read a recorded request's URL without a non-null assertion. */
function urlOf(calls: readonly Request[], index: number) {
  const request = calls[index];
  if (request === undefined) {
    throw new Error(`no request at index ${index}`);
  }
  return new URL(request.url);
}

describe('usePostsInfinite', () => {
  it('loads the first page and reports total + hasMore', async () => {
    pagedFetch(['p1', 'p2', 'p3']);
    const { result } = renderHook(
      () => usePostsInfinite(undefined, { pageSize: 1 }),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.items.map((p) => p.id)).toEqual(['p1']);
    expect(result.current.total).toBe(3);
    expect(result.current.hasMore).toBe(true);
  });

  it('appends pages on loadMore, page by page, until exhausted', async () => {
    const calls = pagedFetch(['p1', 'p2', 'p3']);
    const { result } = renderHook(
      () => usePostsInfinite(undefined, { pageSize: 1, live: false }),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.items.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(result.current.hasMore).toBe(true);

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(3));
    expect(result.current.items.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(result.current.hasMore).toBe(false);

    // Each page used the envelope-derived next offset (0 → 1 → 2).
    const offsets = calls.map(
      (_, i) => urlOf(calls, i).searchParams.get('offset'),
    );
    expect(offsets).toEqual(['0', '1', '2']);
  });

  it('loadMore is a no-op once hasMore is false', async () => {
    const calls = pagedFetch(['only']);
    const { result } = renderHook(
      () => usePostsInfinite(undefined, { live: false }),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(result.current.hasMore).toBe(false));
    act(() => result.current.loadMore());
    await Promise.resolve();
    expect(calls).toHaveLength(1);
  });

  it('forwards filters and page size to the request', async () => {
    const calls = pagedFetch(['p1']);
    renderHook(
      () =>
        usePostsInfinite(
          { profile_id: 'prof_1', variant_status: ['scheduled'] },
          { pageSize: 5, live: false },
        ),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(calls).toHaveLength(1));
    const url = urlOf(calls, 0);
    expect(url.searchParams.get('profile_id')).toBe('prof_1');
    expect(url.searchParams.get('limit')).toBe('5');
    expect(url.searchParams.get('offset')).toBe('0');
    expect(url.searchParams.get('variant_status')).toBe('scheduled');
  });

  it('surfaces a typed PostrunError on a failed page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              type: 'https://docs.postrun.ai/errors/internal_error',
              title: 'Something went wrong',
              status: 500,
              code: 'internal_error',
            }),
            { status: 500, headers: { 'content-type': 'application/json' } },
          ),
      ),
    );

    const { result } = renderHook(() => usePostsInfinite(), {
      wrapper: testWrapper(),
    });

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.error).toBeInstanceOf(PostrunError);
  });
});

describe('useInfiniteList', () => {
  it('appends pages on loadMore until exhausted', async () => {
    pagedFetch(['med_1', 'med_2']);
    const { result } = renderHook(
      () => useMediaLibrary(undefined, 1),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.items).toHaveLength(2));
    expect(result.current.items.map((m) => m.id)).toEqual(['med_1', 'med_2']);
    expect(result.current.hasMore).toBe(false);
  });

  it('keeps the same items array across renders, before and after loading', async () => {
    pagedFetch(['med_1']);
    const { result, rerender } = renderHook(
      () => useMediaLibrary(undefined, 1),
      { wrapper: testWrapper() },
    );
    const itemsOfTwoRenders = () => {
      const { items } = result.current;
      rerender();
      return [items, result.current.items];
    };

    const [none, stillNone] = itemsOfTwoRenders();
    expect(none).toEqual([]);
    expect(stillNone).toBe(none);

    await waitFor(() => expect(result.current.items).toHaveLength(1));
    const [loaded, stillLoaded] = itemsOfTwoRenders();
    expect(stillLoaded).toBe(loaded);
  });

  it('takes an endpoint with a path, and one with a required filter', async () => {
    const calls = pagedFetch(['a', 'b']);
    const path = { id: 'x_1' };
    const { result } = renderHook(
      () => {
        const { client } = usePostrun();
        const connections = useInfiniteList(
          connectionsListByProfileInfiniteOptions({ client, path }),
          { pageSize: 1 },
        );
        const categories = useInfiniteList(
          youtubeListCategoriesInfiniteOptions({
            client,
            path,
            query: { region: 'DE' },
          }),
          { pageSize: 5 },
        );
        const connection: Connection | undefined = connections.items[0];
        return { connections, categories, connection };
      },
      { wrapper: testWrapper() },
    );
    await waitFor(() => expect(result.current.connection?.id).toBe('a'));
    await waitFor(() => expect(result.current.categories.total).toBe(2));

    act(() => result.current.connections.loadMore());
    await waitFor(() =>
      expect(result.current.connections.items).toHaveLength(2),
    );

    const sent = calls.map(({ url }) => url.replace(/^.*\/v1/, ''));
    expect(sent.sort()).toEqual([
      '/connections/x_1/youtube/categories?region=DE&limit=5&offset=0',
      '/profiles/x_1/connections?limit=1&offset=0',
      '/profiles/x_1/connections?limit=1&offset=1',
    ]);
  });

  it('forwards filters (incl. metadata) and page size to the request', async () => {
    const calls = pagedFetch(['med_1']);
    renderHook(
      () =>
        useMediaLibrary(
          { profile_id: 'prof_1', kind: 'image', metadata: { plan: 'pro' } },
          5,
        ),
      { wrapper: testWrapper() },
    );

    await waitFor(() => expect(calls).toHaveLength(1));
    const url = urlOf(calls, 0);
    expect(url.searchParams.get('profile_id')).toBe('prof_1');
    expect(url.searchParams.get('kind')).toBe('image');
    expect(url.searchParams.get('limit')).toBe('5');
    expect(url.searchParams.get('offset')).toBe('0');
    expect(JSON.parse(url.searchParams.get('metadata') ?? 'null')).toEqual({
      plan: 'pro',
    });
  });
});
