import { AuthError } from '@nangohq/frontend';
import { expect, test, vi } from 'vitest';

import { PostrunError } from '@postrun/js';
import type { Connection, DiscoverableAccount } from '@postrun/js';

import {
  type ConnectMachineDeps,
  runEmbeddedConnect,
} from './connect-machine';

const PENDING_CONN: Connection = {
  id: 'conn_1',
  object: 'connection',
  profile_id: 'prof_1',
  platform: 'x',
  status: 'pending',
  external_account_id: null,
  external_account_name: null,
  username: null,
  avatar_url: null,
  profile_url: null,
  reauth_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  capabilities: null,
};

const ACTIVE_CONN: Connection = {
  ...PENDING_CONN,
  status: 'active',
  external_account_id: 'acc_1',
  external_account_name: 'Acme',
};

const ACCOUNT: DiscoverableAccount = {
  external_account_id: 'acc_1',
  name: 'Acme',
  selection: { status: 'selectable' },
};

/** Default deps = the happy single-account path; override per test. */
function makeDeps(over: Partial<ConnectMachineDeps> = {}): ConnectMachineDeps {
  return {
    authorize: async () => 'nango_conn_1',
    chooseAccount: async () => 'acc_1',
    listByGrantId: async () => [ACTIVE_CONN],
    discoverAccounts: async () => [ACCOUNT],
    selectAccount: async () => ACTIVE_CONN,
    discardPending: async () => {},
    pollIntervalMs: 1,
    pollTimeoutMs: 50,
    ...over,
  };
}

const postrunError = (status: number, code: string) =>
  new PostrunError(status, { status, code, title: code, type: code });

test('single-account: the grant polls back an already-active connection', async () => {
  const outcome = await runEmbeddedConnect(makeDeps());
  expect(outcome).toEqual({ status: 'active', connection: ACTIVE_CONN });
});

test('multi-account: discover → pick → select activates the connection', async () => {
  const chooseAccount = vi.fn(async () => 'acc_1');
  const selectAccount = vi.fn(async () => ACTIVE_CONN);
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [ACCOUNT],
      chooseAccount,
      selectAccount,
    }),
  );

  expect(chooseAccount).toHaveBeenCalledWith([ACCOUNT]);
  expect(selectAccount).toHaveBeenCalledWith('conn_1', 'acc_1');
  expect(outcome).toEqual({ status: 'active', connection: ACTIVE_CONN });
});

test('closing the popup is cancelled, not an error', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      authorize: async () => {
        throw new AuthError('closed', 'window_closed');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'cancelled' });
});

test('a blocked popup is cancelled, so the next click can try again', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      authorize: async () => {
        throw new AuthError('blocked', 'blocked_by_browser');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'cancelled' });
});

test('any other AuthError is auth_failed', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      authorize: async () => {
        throw new AuthError('boom', 'unknown_error');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'auth_failed' });
});

test('a non-AuthError grant rejection is still a typed auth_failed (never thrown)', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      authorize: async () => {
        throw new Error('network down');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'auth_failed' });
});

test('a slow webhook (row never appears) resolves to connected_pending', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({ listByGrantId: async () => [] }),
  );
  expect(outcome).toEqual({ status: 'connected_pending' });
});

test('a reconnect whose grant never lands on the connection is account_not_available', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({ listByGrantId: async () => [], reconnecting: true }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'account_not_available' });
});

test('a reconnect of the same account resolves the connection active', async () => {
  const outcome = await runEmbeddedConnect(makeDeps({ reconnecting: true }));
  expect(outcome).toEqual({ status: 'active', connection: ACTIVE_CONN });
});

test('discovery not_implemented (out-of-band binding) is connected_pending', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => {
        throw postrunError(501, 'not_implemented');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'connected_pending' });
});

test('a grant without every permission surfaces reauth_required', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => {
        throw postrunError(409, 'connection_reauth_required');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'reauth_required' });
});

test('a new sign-in with nothing left to connect discards its connection and ends nothing_to_connect', async () => {
  const chooseAccount = vi.fn(async () => 'acc_1');
  const discardPending = vi.fn(async () => {});
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [],
      chooseAccount,
      discardPending,
    }),
  );
  expect(chooseAccount).not.toHaveBeenCalled();
  expect(discardPending).toHaveBeenCalledWith('conn_1');
  expect(outcome).toEqual({ status: 'error', reason: 'nothing_to_connect' });
});

test('a discard of a connection already gone still ends nothing_to_connect', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [],
      discardPending: async () => {
        throw postrunError(404, 'not_found');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'nothing_to_connect' });
});

test('a discard refused while a pick of the connection is running is connected_pending', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [],
      discardPending: async () => {
        throw postrunError(409, 'conflict');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'connected_pending' });
});

test.each([
  ['a refused discard', () => postrunError(410, 'link_revoked')],
  ['a network failure', () => new Error('network down')],
])('%s while discarding is select_failed', async (_case, failure) => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [],
      discardPending: async () => {
        throw failure();
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'select_failed' });
});

test('a reconnect with nothing to pick keeps its connection and stays pending', async () => {
  const discardPending = vi.fn(async () => {});
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      discoverAccounts: async () => [],
      discardPending,
      reconnecting: true,
    }),
  );
  expect(discardPending).not.toHaveBeenCalled();
  expect(outcome).toEqual({ status: 'connected_pending' });
});

test('a reauth-required select surfaces reauth_required', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      selectAccount: async () => {
        throw postrunError(409, 'connection_reauth_required');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'reauth_required' });
});

test('a select on a full link surfaces link_full', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      selectAccount: async () => {
        throw postrunError(409, 'link_full');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'link_full' });
});

test('a select while another pick of the connection is running is connected_pending', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      selectAccount: async () => {
        throw postrunError(409, 'conflict');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'connected_pending' });
});

test('any other select failure is select_failed', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => [PENDING_CONN],
      selectAccount: async () => {
        throw postrunError(422, 'account_not_available');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'select_failed' });
});

test('a polling READ error (not a timeout) is connection_not_found', async () => {
  const outcome = await runEmbeddedConnect(
    makeDeps({
      listByGrantId: async () => {
        throw new Error('500 from gateway');
      },
    }),
  );
  expect(outcome).toEqual({ status: 'error', reason: 'connection_not_found' });
});
