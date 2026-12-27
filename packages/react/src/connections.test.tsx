import { AuthError } from '@nangohq/frontend';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { ConnectionStatus } from '@postrun/js';
import {
  connectionsGetOptions,
  connectionsListAccountsOptions,
  connectionsListByProfileOptions,
} from '@postrun/js/query';

import {
  useConnect,
  useDisconnect,
  useReconnect,
  useSelectAccount,
} from './connections';
import { usePostrunQuery } from './query';
import { recordFetch, testWrapper } from './test-utils';

const useConnections = (
  profileId: string,
  query?: { status?: ConnectionStatus },
) =>
  usePostrunQuery((client) =>
    connectionsListByProfileOptions({ client, path: { id: profileId }, query }),
  );

const useConnection = (id: string) =>
  usePostrunQuery((client) => connectionsGetOptions({ client, path: { id } }));

const useDiscoverableAccounts = (id: string) =>
  usePostrunQuery((client) =>
    connectionsListAccountsOptions({ client, path: { id } }),
  );

// Mock the Nango frontend popup, but keep the REAL `AuthError` so the machine's
// `instanceof AuthError` checks work. `authMock` is the in-page `nango.auth()`;
// `nangoCtor` captures the `new Nango({ host, connectSessionToken })` args.
const { authMock, clearMock, nangoCtor } = vi.hoisted(() => {
  const authMock = vi.fn();
  const clearMock = vi.fn();
  const nangoCtor = vi.fn((_opts: { host: string; connectSessionToken: string }) => ({
    auth: authMock,
    clear: clearMock,
  }));
  return { authMock, clearMock, nangoCtor };
});

vi.mock('@nangohq/frontend', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nangohq/frontend')>();
  return { ...actual, default: nangoCtor };
});

/** The link a connect or reconnect creates, and the sign-in session it starts. */
const LINK = {
  id: 'link_1',
  kind: 'connect',
  url: `https://postrun.ai/connect?code=${'c'.repeat(43)}`,
  expires_at: '2026-01-01T00:10:00Z',
};

const SESSION = {
  connect_session_token: 'cst_1',
  connect_host: 'https://auth.postrun.ai',
  provider_config_key: 'twitter-v2',
  session_expires_at: '2026-01-01T00:30:00Z',
  profile_id: 'prof_1',
  platform: 'x',
  connection_id: null,
  return_url: null,
};

/** Route-aware fetch stub: pick a response per (method, pathname). A session
 * request the route leaves unanswered returns {@link SESSION}. */
function stubRoutes(
  route: (
    method: string,
    pathname: string,
    url: URL,
  ) => { body: unknown; status?: number } | undefined,
) {
  const calls: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      const url = new URL(request.url);
      const match =
        route(request.method, url.pathname, url) ??
        (request.method === 'POST' && url.pathname.endsWith('/links/link_1/connect/sessions')
          ? { body: SESSION }
          : undefined);
      if (!match) throw new Error(`no route for ${request.method} ${url.pathname}`);
      return new Response(JSON.stringify(match.body), {
        status: match.status ?? 200,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return calls;
}

const CONNECTION = {
  id: 'conn_1',
  object: 'connection',
  profile_id: 'prof_1',
  platform: 'x',
  external_account_id: null,
  external_account_name: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

const ACTIVE = {
  ...CONNECTION,
  external_account_id: 'acc_1',
  external_account_name: 'Acme',
};

const CONN_LIST = {
  object: 'list',
  data: [CONNECTION],
  total: 1,
  limit: 20,
  offset: 0,
  has_more: false,
};

const ACCOUNTS = {
  object: 'list',
  data: [
    {
      external_account_id: 'acc_1',
      name: 'Acme',
      selection: { status: 'selectable' },
    },
  ],
};

/** A connections list filtered to the grant's row (the poll's response). */
const listOf = (connection: unknown) => ({
  object: 'list',
  data: [connection],
  total: 1,
  limit: 20,
  offset: 0,
  has_more: false,
});

afterEach(() => {
  vi.unstubAllGlobals();
  authMock.mockReset();
  clearMock.mockClear();
  nangoCtor.mockClear();
});

test('useSelectAccount activates the connection by id', async () => {
  const calls = recordFetch(ACTIVE);
  const { result } = renderHook(() => useSelectAccount(), {
    wrapper: testWrapper(),
  });

  let activated: unknown;
  await act(async () => {
    activated = await result.current.mutateAsync({
      id: 'conn_1',
      external_account_id: 'acc_1',
    });
  });

  expect(calls[0]!.method).toBe('PATCH');
  expect(new URL(calls[0]!.url).pathname).toMatch(/\/connections\/conn_1$/);
  expect(await calls[0]!.json()).toEqual({ external_account_id: 'acc_1' });
  expect(activated).toEqual(ACTIVE);
});

test('useConnect creates a link and starts its sign-in session on mount (gesture-safe), then becomes idle', async () => {
  const calls = stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x' }),
    { wrapper: testWrapper() },
  );

  expect(result.current.state.phase).toBe('preparing');
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
    'POST /v1/profiles/prof_1/connect',
    'POST /v1/links/link_1/connect/sessions',
  ]);
  expect(await calls[0]!.json()).toEqual({ platforms: ['x'] });
  expect(await calls[1]!.json()).toEqual({});
});

test.each([
  [409, 'link_full', 'link_full'],
  [409, 'link_used', 'link_used'],
  [410, 'link_revoked', 'link_revoked'],
  [404, 'not_found', 'link_invalid'],
  [422, 'validation_failed', 'link_invalid'],
  [502, 'connect_session_unavailable', 'prepare_failed'],
])('useConnect: a session request answering %i %s ends in error %s', async (status, code, reason) => {
  stubRoutes((method, pathname) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (method === 'POST' && pathname.endsWith('/links/link_1/connect/sessions'))
      return { body: { type: 'about:blank', title: 'x', status, code }, status };
    return undefined;
  });
  const onError = vi.fn();

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onError }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.state).toEqual({ phase: 'error', reason }));
  expect(onError).toHaveBeenCalledWith(reason);
  expect(nangoCtor).not.toHaveBeenCalled();
});

test('useConnect: start() opens nango.auth() in-page (no redirect) → single-account active', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    // The poll, filtered by the Nango connection id, returns the active row.
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onConnected = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onConnected }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('active'));
  // Constructed with the pre-minted token + host; auth() called with the key.
  expect(nangoCtor).toHaveBeenCalledWith({
    host: 'https://auth.postrun.ai',
    connectSessionToken: 'cst_1',
  });
  expect(authMock).toHaveBeenCalledWith('twitter-v2');
  expect(onConnected).toHaveBeenCalledWith(ACTIVE);
  if (result.current.state.phase === 'active') {
    expect(result.current.state.connection).toEqual(ACTIVE);
  }
});

test('useReconnect mints its session from the connection and resolves it active', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_2',
  });
  const calls = stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connections/conn_1/reconnect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/profiles/prof_1/connections') &&
      url.searchParams.get('grant_id') === 'nango_2'
    )
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onConnected = vi.fn();
  const { result } = renderHook(
    () =>
      useReconnect({ profileId: 'prof_1', connectionId: 'conn_1', onConnected }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('active'));
  expect(onConnected).toHaveBeenCalledWith(ACTIVE);
  expect(calls.some((call) => call.url.endsWith('/profiles/prof_1/connect'))).toBe(
    false,
  );
});

test('useConnect: multi-account grant exposes the picker, then select() activates', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(CONNECTION) }; // PENDING (no account yet)
    if (method === 'GET' && pathname.endsWith('/accounts'))
      return { body: ACCOUNTS };
    if (method === 'PATCH' && pathname.endsWith('/connections/conn_1'))
      return { body: ACTIVE };
    return undefined;
  });

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x' }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  // The host gets the discoverable accounts to render its own picker.
  await waitFor(() => expect(result.current.state.phase).toBe('picking'));
  if (result.current.state.phase === 'picking') {
    expect(result.current.state.accounts).toEqual(ACCOUNTS.data);
  }

  act(() => result.current.select('acc_1'));

  await waitFor(() => expect(result.current.state.phase).toBe('active'));
});

test('useConnect: a sign-in with nothing left to connect discards its connection through its own link', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'facebook',
    connectionId: 'nango_1',
  });
  const onError = vi.fn();
  const calls = stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/profiles/prof_1/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(CONNECTION) };
    if (method === 'GET' && pathname.endsWith('/accounts'))
      return { body: { object: 'list', data: [] } };
    if (method === 'POST' && pathname.endsWith('/connect/discard'))
      return { body: { profile_id: 'prof_1', allow_disconnect: false, networks: [] } };
    return undefined;
  });

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'facebook_page', onError }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() =>
    expect(result.current.state).toEqual({ phase: 'error', reason: 'nothing_to_connect' }),
  );
  expect(onError).toHaveBeenCalledWith('nothing_to_connect');
  const discard = calls.find((call) => call.url.endsWith('/connect/discard'))!;
  expect(new URL(discard.url).pathname).toMatch(/\/links\/link_1\/connect\/discard$/);
  expect(discard.headers.get('Authorization')).toBe('Bearer tok');
  expect(await discard.json()).toEqual({ connection_id: 'conn_1' });
});

test('useConnect: a window_closed AuthError resolves to cancelled (not an error)', async () => {
  authMock.mockRejectedValue(new AuthError('closed', 'window_closed'));
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x' }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('cancelled'));
});

test('useConnect: a popup that reports closed before the grant lands still connects', async () => {
  // Nango's documented contract: with `detectClosedAuthWindow: true` it rejects
  // `window_closed` as soon as the popup handle reports closed, which a
  // `Cross-Origin-Opener-Policy` provider page (Google) does at once while the
  // popup is still open. Without the option, the grant arrives over Nango's
  // websocket when the user finishes.
  authMock.mockImplementation(
    (_key: string, options?: { detectClosedAuthWindow?: boolean }) =>
      options?.detectClosedAuthWindow
        ? Promise.reject(new AuthError('closed', 'window_closed'))
        : new Promise((resolve) =>
            setTimeout(
              () => resolve({ providerConfigKey: 'youtube', connectionId: 'nango_1' }),
              20,
            ),
          ),
  );
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onCancelled = vi.fn();
  const onSuccess = vi.fn();
  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'youtube', onCancelled, onSuccess }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('active'));
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(onCancelled).not.toHaveBeenCalled();
});

test('useConnect: reset() while connecting cancels cleanly — closes the popup, back to idle, no callbacks', async () => {
  let resolveAuth: (value: { providerConfigKey: string; connectionId: string }) => void =
    () => {};
  authMock.mockReturnValue(
    new Promise((resolve) => {
      resolveAuth = resolve;
    }),
  );
  stubRoutes((method, pathname) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (method === 'GET' && pathname.endsWith('/connections'))
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onSuccess = vi.fn();
  const onError = vi.fn();
  const onCancelled = vi.fn();
  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', onSuccess, onError, onCancelled }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());
  expect(result.current.state.phase).toBe('connecting');

  act(() => result.current.reset());
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));
  expect(clearMock).toHaveBeenCalledTimes(1);

  await act(async () => {
    resolveAuth({ providerConfigKey: 'twitter-v2', connectionId: 'nango_1' });
    await new Promise((r) => setTimeout(r, 10));
  });

  expect(result.current.state.phase).toBe('idle');
  expect(onSuccess).not.toHaveBeenCalled();
  expect(onError).not.toHaveBeenCalled();
  expect(onCancelled).not.toHaveBeenCalled();
});

test('useConnect: a re-entrant start() while a flow is running is a no-op (one popup)', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(CONNECTION) }; // PENDING → parks in `picking`
    if (method === 'GET' && pathname.endsWith('/accounts'))
      return { body: ACCOUNTS };
    return undefined;
  });

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x' }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());
  await waitFor(() => expect(result.current.state.phase).toBe('picking'));

  // A second click mid-flow must NOT open a second popup or race a 2nd machine.
  act(() => result.current.start());
  expect(authMock).toHaveBeenCalledTimes(1);
});

test('useConnect: reset() during picking unwinds the flow and re-mints to idle', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(CONNECTION) };
    if (method === 'GET' && pathname.endsWith('/accounts'))
      return { body: ACCOUNTS };
    return undefined;
  });

  const onConnected = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onConnected }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());
  await waitFor(() => expect(result.current.state.phase).toBe('picking'));

  // Abandon mid-pick: the parked machine must unwind (its pick is rejected), and
  // a fresh session re-mints back to `idle` — never a hang, never `onConnected`.
  act(() => result.current.reset());
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));
  expect(onConnected).not.toHaveBeenCalled();
});

test('useConnect: unmounting mid-flow fires no onConnected (no setState after unmount)', async () => {
  let resolveAuth: (v: { providerConfigKey: string; connectionId: string }) => void = () => {};
  authMock.mockReturnValue(
    new Promise((resolve) => {
      resolveAuth = resolve;
    }),
  );
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onConnected = vi.fn();
  const onSuccess = vi.fn();
  const { result, unmount } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', onConnected, onSuccess }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start()); // popup open, grant in-flight (not resolved)
  unmount(); // tear down while connecting → flow abandoned

  // Now let the grant resolve; the abandoned machine completes but must be inert.
  await act(async () => {
    resolveAuth({ providerConfigKey: 'twitter-v2', connectionId: 'nango_1' });
    await new Promise((r) => setTimeout(r, 0));
  });

  expect(onConnected).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled(); // no callback for an abandoned flow
});

test('useConnect: abandoning WHILE connecting (before the picker) never flips to a stale picking', async () => {
  // Park the flow in discovery (after auth + poll, before the picker) via a gate,
  // abandon it (reset), let it re-mint to idle, THEN release discovery. The
  // stale machine must NOT flip the (new) state to `picking` with old accounts.
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  let releaseAccounts: () => void = () => {};
  const accountsGate = new Promise<void>((resolve) => {
    releaseAccounts = resolve;
  });
  const calls: Request[] = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      const { pathname } = new URL(request.url);
      if (request.method === 'POST' && pathname.endsWith('/connect'))
        return json(LINK, 201);
      if (request.method === 'POST' && pathname.endsWith('/links/link_1/connect/sessions'))
        return json(SESSION);
      if (request.method === 'GET' && pathname.endsWith('/connections'))
        return json(listOf(CONNECTION)); // PENDING → goes to discovery
      if (request.method === 'GET' && pathname.endsWith('/accounts')) {
        await accountsGate; // park here, mid-flow, until released
        return json(ACCOUNTS);
      }
      throw new Error(`no route for ${request.method} ${pathname}`);
    }),
  );

  const onConnected = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onConnected }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());
  // Wait until discovery is in-flight (the /accounts call was made and parked).
  await waitFor(() =>
    expect(calls.some((c) => c.url.endsWith('/accounts'))).toBe(true),
  );

  // Abandon mid-flow, BEFORE the picker is reached, and let it re-mint to idle.
  act(() => result.current.reset());
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  // Now release the stale discovery. The abandoned machine must stay inert.
  await act(async () => {
    releaseAccounts();
    await new Promise((r) => setTimeout(r, 0));
  });

  expect(result.current.state.phase).toBe('idle'); // NOT 'picking'
  expect(onConnected).not.toHaveBeenCalled();
});

test('useConnect: a SYNCHRONOUS Nango/auth throw becomes a typed auth_failed (not an uncaught throw)', async () => {
  // The Nango SDK throws AuthError synchronously for invalid host / missing
  // token — that must convert to a typed outcome, not escape start() and wedge
  // the flow (inFlightRef stuck → no retry).
  authMock.mockImplementation(() => {
    throw new AuthError('Invalid URL provided for the Nango host.', 'invalid_host_url');
  });
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x' }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  // Must NOT throw synchronously out of the click handler.
  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('error'));
  if (result.current.state.phase === 'error') {
    expect(result.current.state.reason).toBe('auth_failed');
  }
});

test('useConnect: onError fires with the typed reason on failure', async () => {
  authMock.mockImplementation(() => {
    throw new AuthError('bad host', 'invalid_host_url');
  });
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const onError = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onError }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(onError).toHaveBeenCalledWith('auth_failed'));
});

test('useConnect: onCancelled fires on a window_closed AuthError', async () => {
  authMock.mockRejectedValue(new AuthError('closed', 'window_closed'));
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const onCancelled = vi.fn();
  const onSuccess = vi.fn();
  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', onCancelled, onSuccess }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(onCancelled).toHaveBeenCalledTimes(1));
  expect(onSuccess).not.toHaveBeenCalled(); // cancel is not a success
});

test('useConnect: a successful connect auto-refetches useConnections', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  const listCalls: string[] = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      const { pathname } = url;
      if (request.method === 'POST' && pathname.endsWith('/connect'))
        return json(LINK, 201);
      if (request.method === 'POST' && pathname.endsWith('/links/link_1/connect/sessions'))
        return json(SESSION);
      if (request.method === 'GET' && pathname.endsWith('/connections')) {
        // The flow's correlation poll (filtered) vs the `useConnections` query.
        if (url.searchParams.get('grant_id') === 'nango_1')
          return json(listOf(ACTIVE));
        listCalls.push(pathname);
        return json(CONN_LIST);
      }
      throw new Error(`no route for ${request.method} ${pathname}`);
    }),
  );

  const { result } = renderHook(
    () => ({
      list: useConnections('prof_1'),
      connect: useConnect({ profileId: 'prof_1', platform: 'x' }),
    }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
  await waitFor(() => expect(result.current.connect.state.phase).toBe('idle'));
  expect(listCalls).toHaveLength(1); // initial useConnections fetch

  act(() => result.current.connect.start());
  await waitFor(() =>
    expect(result.current.connect.state.phase).toBe('active'),
  );

  // The auto-invalidate refetched the connections list — no manual refetch.
  await waitFor(() => expect(listCalls).toHaveLength(2));
});

test('useConnect: prepareOnMount=false defers minting until prepare()', async () => {
  const calls = stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', prepareOnMount: false }),
    { wrapper: testWrapper() },
  );

  // No mint on mount — it sits in `preparing` with zero network calls…
  await waitFor(() => expect(result.current.state.phase).toBe('preparing'));
  expect(calls).toHaveLength(0);

  // …until the host calls prepare() (the picker-on-intent path).
  act(() => result.current.prepare());
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));
  expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
    '/v1/profiles/prof_1/connect',
    '/v1/links/link_1/connect/sessions',
  ]);
});

test('useConnect: start() before a session is held kicks prepare() (no popup yet)', async () => {
  const calls = stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', prepareOnMount: false }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('preparing'));

  // A click with no prior intent must NOT open a popup, but it kicks a mint so
  // the next click works.
  act(() => result.current.start());
  expect(authMock).not.toHaveBeenCalled();
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));
  expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
    '/v1/profiles/prof_1/connect',
    '/v1/links/link_1/connect/sessions',
  ]);
});

test.each([
  [500, 'internal_error'],
  [404, 'not_found'],
])('useConnect: creating the link failing with %i %s fires onError(prepare_failed)', async (status, code) => {
  // POST /connect fails — no link, so no session (vs a Nango grant failure, or
  // the link refusing a session). Each origin carries its own reason.
  const calls = stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: { code, status }, status }
      : undefined,
  );

  const onError = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onError }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.state.phase).toBe('error'));
  if (result.current.state.phase === 'error') {
    expect(result.current.state.reason).toBe('prepare_failed');
  }
  expect(onError).toHaveBeenCalledWith('prepare_failed');
  expect(calls.some((call) => call.url.endsWith('/links/link_1/connect/sessions'))).toBe(false);
});

test('useConnect: a 2xx connect with no body surfaces a typed error (no silent hang)', async () => {
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: null, status: 201 }
      : undefined,
  );

  const onError = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onError }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.state.phase).toBe('error'));
  expect(onError).toHaveBeenCalledWith('prepare_failed');
});

test('useConnect: prepare() is idempotent — rapid calls mint exactly once', async () => {
  const calls = stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', prepareOnMount: false }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('preparing'));

  act(() => {
    result.current.prepare();
    result.current.prepare();
    result.current.prepare();
  });

  await waitFor(() => expect(result.current.state.phase).toBe('idle'));
  expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
    '/v1/profiles/prof_1/connect',
    '/v1/links/link_1/connect/sessions',
  ]);
});

test('useConnect: onError does not fire for a flow abandoned before it settles', async () => {
  let rejectAuth: (reason: Error) => void = () => {};
  authMock.mockReturnValue(
    new Promise((_resolve, reject) => {
      rejectAuth = reject;
    }),
  );
  stubRoutes((method, pathname) =>
    method === 'POST' && pathname.endsWith('/connect')
      ? { body: LINK, status: 201 }
      : undefined,
  );

  const onError = vi.fn();
  const { result, unmount } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onError }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start()); // grant in-flight (not settled)
  unmount(); // abandon while connecting

  await act(async () => {
    rejectAuth(new AuthError('boom', 'unknown_error'));
    await new Promise((r) => setTimeout(r, 0));
  });

  expect(onError).not.toHaveBeenCalled(); // stale flow → no callback
});

test('useConnect: onSuccess fires on a single-account active connect', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(ACTIVE) };
    return undefined;
  });

  const onSuccess = vi.fn();
  const { result } = renderHook(
    () => useConnect({ profileId: 'prof_1', platform: 'x', onSuccess }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() => expect(result.current.state.phase).toBe('active'));
  expect(onSuccess).toHaveBeenCalledTimes(1);
});

test('useConnect: onSuccess ALSO fires on connected_pending (grant landed, binds out-of-band)', async () => {
  authMock.mockResolvedValue({
    providerConfigKey: 'twitter-v2',
    connectionId: 'nango_1',
  });
  stubRoutes((method, pathname, url) => {
    if (method === 'POST' && pathname.endsWith('/connect'))
      return { body: LINK, status: 201 };
    if (
      method === 'GET' &&
      pathname.endsWith('/connections') &&
      url.searchParams.get('grant_id') === 'nango_1'
    )
      return { body: listOf(CONNECTION) }; // PENDING (no account)
    // Discovery not supported → connected_pending (fast — no poll timeout).
    if (method === 'GET' && pathname.endsWith('/accounts'))
      return { body: { code: 'not_implemented', status: 501 }, status: 501 };
    return undefined;
  });

  const onSuccess = vi.fn();
  const onConnected = vi.fn();
  const { result } = renderHook(
    () =>
      useConnect({ profileId: 'prof_1', platform: 'x', onSuccess, onConnected }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.state.phase).toBe('idle'));

  act(() => result.current.start());

  await waitFor(() =>
    expect(result.current.state.phase).toBe('connected_pending'),
  );
  expect(onSuccess).toHaveBeenCalledTimes(1);
  expect(onConnected).not.toHaveBeenCalled(); // no bound connection on pending
});

test('useDisconnect deletes a connection by id', async () => {
  const calls = recordFetch({
    id: 'conn_1',
    object: 'connection',
    deleted: true,
  });
  const { result } = renderHook(() => useDisconnect(), {
    wrapper: testWrapper(),
  });

  await act(async () => {
    await result.current.mutateAsync('conn_1');
  });

  expect(calls[0]!.method).toBe('DELETE');
  expect(new URL(calls[0]!.url).pathname).toMatch(/\/connections\/conn_1$/);
});

/** The distinct reads in `calls`, as `path?query`. */
const readsOf = (calls: readonly Request[]) =>
  [
    ...new Set(
      calls
        .filter(({ method }) => method === 'GET')
        .map(({ url }) => url.replace(/^.*\/v1/, '')),
    ),
  ].sort();

test('selecting an account refreshes every connection list, the connection and its accounts', async () => {
  const calls = recordFetch(CONN_LIST);
  const { result } = renderHook(
    () => ({
      reads: [
        useConnections('prof_1'),
        useConnections('prof_1', { status: 'active' }),
        useConnections('prof_2'),
        useConnection('conn_1'),
        useDiscoverableAccounts('conn_1'),
        useConnection('conn_2'),
      ],
      select: useSelectAccount(),
    }),
    { wrapper: testWrapper() },
  );
  await waitFor(() =>
    expect(result.current.reads.every(({ isSuccess }) => isSuccess)).toBe(true),
  );
  calls.length = 0;

  await act(() =>
    result.current.select.mutateAsync({
      id: 'conn_1',
      external_account_id: 'acc_1',
    }),
  );

  await waitFor(() =>
    expect(readsOf(calls)).toEqual([
      '/connections/conn_1',
      '/connections/conn_1/accounts',
      '/profiles/prof_1/connections',
      '/profiles/prof_1/connections?status=active',
      '/profiles/prof_2/connections',
    ]),
  );
});

test('disconnecting refreshes every connection list and forgets the connection', async () => {
  const calls = recordFetch(CONN_LIST);
  const wrapper = testWrapper();
  const { result } = renderHook(
    () => ({
      reads: [
        useConnections('prof_1', { status: 'active' }),
        useConnections('prof_2'),
      ],
      disconnect: useDisconnect(),
    }),
    { wrapper },
  );
  const opened = renderHook(() => useConnection('conn_1'), { wrapper });
  await waitFor(() => expect(opened.result.current.isSuccess).toBe(true));
  opened.unmount();
  calls.length = 0;

  await act(() => result.current.disconnect.mutateAsync('conn_1'));

  await waitFor(() =>
    expect(readsOf(calls)).toEqual([
      '/profiles/prof_1/connections?status=active',
      '/profiles/prof_2/connections',
    ]),
  );
  const reopened = renderHook(() => useConnection('conn_1'), { wrapper });
  expect(reopened.result.current.data).toBeUndefined();
});
