import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, render, renderHook } from '@testing-library/react';
import { type ReactNode, StrictMode, useState } from 'react';
import { expect, test, vi } from 'vitest';

import { profilesList } from '@postrun/js';
import { postsValidateOptions } from '@postrun/js/query';

import { PostrunProvider, usePostrun } from './context';
import { usePost, usePostsInfinite } from './posts';
import { usePostrunQuery } from './query';
import { recordFetch } from './test-utils';

/**
 * The headline guarantee: the client is constructed ONCE and stays referentially
 * stable across re-renders, even though callers pass a brand-new `getToken`
 * closure on every render. A thrashing client would reset per-request state and
 * defeat any token caching we layer on later.
 */
test('keeps one stable client across re-renders despite a new getToken each render', () => {
  const seen: unknown[] = [];

  function Capture() {
    seen.push(usePostrun().client);
    return null;
  }

  function Parent() {
    const [n, setN] = useState(0);
    return (
      // A fresh arrow on every render — the common real-world case.
      <PostrunProvider getToken={() => `tok-${n}`}>
        <button onClick={() => setN((v) => v + 1)}>rerender</button>
        <Capture />
      </PostrunProvider>
    );
  }

  const { getByText } = render(<Parent />);
  act(() => getByText('rerender').click());

  expect(seen.length).toBeGreaterThanOrEqual(2);
  expect(seen[0]).toBe(seen[seen.length - 1]);
});

test('throws a clear, actionable error when used outside a provider', () => {
  expect(() => renderHook(() => usePostrun())).toThrow(
    /within a <PostrunProvider>/,
  );
});

test.each([
  [422, 'validation_failed', 'error', 1],
  [500, 'internal_error', 'pending', 2],
])(
  'a read answered with %i %s is %s after 2 seconds and %i request(s)',
  async (status, code, shown, requests) => {
    vi.useFakeTimers();
    const calls = recordFetch({ status, code }, status);
    const { result } = renderHook(
      () =>
        usePostrunQuery((client) =>
          postsValidateOptions({
            client,
            body: { profile_id: 'prof_1', variants: [] },
          }),
        ),
      {
        wrapper: ({ children }) => (
          <PostrunProvider getToken={() => 'tok'}>{children}</PostrunProvider>
        ),
      },
    );

    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(result.current.status).toBe(shown);
    expect(calls).toHaveLength(requests);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  },
);

const PROVIDERS = {
  'the private client': ({ children }: { children: ReactNode }) => (
    <PostrunProvider getToken={() => 'tok'}>{children}</PostrunProvider>
  ),
  'the private client in Strict Mode': ({
    children,
  }: {
    children: ReactNode;
  }) => (
    <StrictMode>
      <PostrunProvider getToken={() => 'tok'}>{children}</PostrunProvider>
    </StrictMode>
  ),
  'an own client that is already mounted': ({
    children,
  }: {
    children: ReactNode;
  }) => {
    const [own] = useState(() => new QueryClient());
    return (
      <QueryClientProvider client={own}>
        <PostrunProvider getToken={() => 'tok'} queryClient={own}>
          {children}
        </PostrunProvider>
      </QueryClientProvider>
    );
  },
};

const RETURNS = {
  'to the tab': (here: boolean) => focusManager.setFocused(here),
  'back online': (here: boolean) => onlineManager.setOnline(here),
};

test.each(
  Object.entries(PROVIDERS).flatMap(([name, wrapper]) =>
    Object.entries(RETURNS).map(
      ([where, set]) => [name, where, wrapper, set] as const,
    ),
  ),
)(
  'with %s, coming %s refetches a stale post and list once each',
  async (_name, _where, wrapper, set) => {
    vi.useFakeTimers();
    const calls = recordFetch({ data: [], variants: [] });
    const { unmount } = renderHook(
      () => [usePost('post_1'), usePostsInfinite({}, { live: false })],
      { wrapper },
    );
    await act(() => vi.advanceTimersByTimeAsync(31_000));
    calls.length = 0;

    await act(async () => {
      set(false);
      set(true);
      await vi.advanceTimersByTimeAsync(1000);
    });

    const paths = calls.map(({ url }) => new URL(url).pathname);
    expect(paths.sort()).toEqual(['/v1/posts', '/v1/posts/post_1']);
    unmount();
    focusManager.setFocused(undefined);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  },
);

test('caches the token across requests and re-fetches the freshest closure on a 401', async () => {
  const sent: string[] = [];
  const okBody = JSON.stringify({
    object: 'list',
    data: [],
    total: 0,
    limit: 20,
    offset: 0,
    has_more: false,
  });
  // First request 200, second 401 (then its retry 200): a 401 — never a token
  // prop change alone — is what makes the client re-fetch the token.
  const statuses = [200, 401, 200];
  let index = 0;
  const fetchMock = vi.fn(async (input: Request) => {
    sent.push(input.headers.get('authorization') ?? '');
    const status = statuses[Math.min(index, statuses.length - 1)]!;
    index += 1;
    return new Response(status === 200 ? okBody : '{}', {
      status,
      headers: { 'content-type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);

  let client: ReturnType<typeof usePostrun>['client'] | undefined;
  function Grab() {
    client = usePostrun().client;
    return null;
  }
  function Tree({ token }: { token: string }) {
    return (
      <PostrunProvider getToken={() => token}>
        <Grab />
      </PostrunProvider>
    );
  }

  const { rerender } = render(<Tree token="tok-A" />);
  await act(async () => {
    if (client) await profilesList({ client });
  });

  // New token prop → new getToken closure. The cached token is reused (NO
  // re-fetch) until the request 401s, which forces a refresh that reads the
  // freshest closure via the provider's ref.
  rerender(<Tree token="tok-B" />);
  await act(async () => {
    if (client) await profilesList({ client });
  });

  expect(sent).toEqual(['Bearer tok-A', 'Bearer tok-A', 'Bearer tok-B']);
  vi.unstubAllGlobals();
});
