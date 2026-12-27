import { AuthError } from '@nangohq/frontend';
import pWaitFor, { TimeoutError } from 'p-wait-for';

import { PostrunError } from '@postrun/js';
import type {
  ConnectSession,
  Connection,
  DiscoverableAccount,
  Link,
  PostrunErrorCode,
} from '@postrun/js';

/**
 * The pure orchestration behind the embedded (no-redirect) connect flow. It is
 * the in-app twin of the hosted `/connect` runner's machine, sharing its exact
 * shape — grant → correlate by the Nango `connectionId` → discover → pick →
 * select — and its two invariants:
 *
 *   1. It NEVER throws: every path resolves to one typed `ConnectOutcome`, so the
 *      hook can map it straight to a UI state and a seam can't crash a host app.
 *   2. Correlation is EXACT: `nango.auth()` resolves with the Nango `connectionId`,
 *      which we pass as the connections list's `grant_id` filter. Polling that
 *      list finds the row this grant produced unambiguously — a concurrent connect
 *      on the same profile can't be mis-picked.
 *
 * All seams (the Nango grant, the host's account picker, the five API calls) are
 * INJECTED, so the whole machine unit-tests without a DOM, a network, or a real
 * `nango.auth()`. The hook (`useConnect`) wires the real seams onto it.
 */

/** Why a connect attempt ended in `error` — actionable reasons for the host. */
export type ConnectErrorReason =
  | 'prepare_failed' // couldn't create the link or start its session (BEFORE any OAuth popup)
  | 'link_full' // the link already connected its most accounts on this platform
  | 'link_used' // a one-time reconnect link already used, or a sign-in still being saved
  | 'link_revoked' // the link was revoked
  | 'link_invalid' // the API knows no such link
  | 'auth_failed' // the Nango grant failed (bad token, validation, unknown)
  | 'connection_not_found' // we couldn't read back the connection the grant made
  | 'select_failed' // discovery/selection failed (and isn't reauth)
  | 'nothing_to_connect' // the sign-in reaches no account that isn't connected already
  | 'reauth_required' // the grant must be reconnected before an account binds
  | 'account_not_available'; // a reconnect authorized a different platform account

/**
 * The single outcome of a connect attempt. `active` carries the activated
 * connection (so the host can call `onConnected`); `connected_pending` means the
 * grant succeeded but no account is bound yet (slow webhook, out-of-band binding,
 * or a pick of it still running) — the host refetches its list, it is NOT an error.
 */
export type ConnectOutcome =
  | { status: 'active'; connection: Connection }
  | { status: 'connected_pending' }
  | { status: 'cancelled' }
  | { status: 'error'; reason: ConnectErrorReason };

export interface ConnectMachineDeps {
  /** Run the Nango OAuth grant; resolves the Nango `connectionId`, or rejects
   * with a typed `AuthError`. The hook fires `nango.auth()` synchronously in the
   * click and hands the in-flight promise here. */
  readonly authorize: () => Promise<string>;
  /** Resolve the user's chosen external account id — the host app's picker. */
  readonly chooseAccount: (accounts: DiscoverableAccount[]) => Promise<string>;
  /** List this profile's connections filtered by the Nango `connectionId`. */
  readonly listByGrantId: (
    grantId: string,
  ) => Promise<Connection[]>;
  /** Discover the accounts reachable through a pending connection's grant. */
  readonly discoverAccounts: (
    connectionId: string,
  ) => Promise<DiscoverableAccount[]>;
  /** Activate a pending connection with the chosen account; resolves the row. */
  readonly selectAccount: (
    connectionId: string,
    externalAccountId: string,
  ) => Promise<Connection>;
  /** Delete the pending connection this link's sign-in created. */
  readonly discardPending: (connectionId: string) => Promise<void>;
  readonly pollIntervalMs: number;
  readonly pollTimeoutMs: number;
  /** The grant reconnects an existing connection, so a grant that never lands
   * on it authorized another platform account (`account_not_available`). */
  readonly reconnecting?: boolean;
}

const PENDING: ConnectOutcome = { status: 'connected_pending' };
const CANCELLED: ConnectOutcome = { status: 'cancelled' };
const active = (connection: Connection): ConnectOutcome => ({
  status: 'active',
  connection,
});
const failed = (reason: ConnectErrorReason): ConnectOutcome => ({
  status: 'error',
  reason,
});

/** Map a Nango `AuthError` onto the typed outcome. Exhaustive (no `default`), so
 * a new `AuthErrorType` in a future Nango release is a compile error here, not a
 * silently-swallowed failure. */
function outcomeForAuthError(error: AuthError): ConnectOutcome {
  switch (error.type) {
    case 'window_closed':
    case 'blocked_by_browser':
      return CANCELLED;
    case 'missing_auth_token':
    case 'invalid_host_url':
    case 'missing_credentials':
    case 'connection_test_failed':
    case 'missing_connect_session_token':
    case 'connection_validation_failed':
    case 'resource_capped':
    case 'unknown_error':
      return failed('auth_failed');
  }
}

export interface ConnectSessionDeps {
  /** Create the connect link (`connectionsConnect` or `connectionsReconnect`). */
  readonly openLink: () => Promise<Link>;
  /** Start the link's sign-in session (`linksCreateConnectSession`). */
  readonly startSession: (linkId: string) => Promise<ConnectSession>;
}

export type ConnectSessionOutcome =
  | { ok: true; linkId: string; session: ConnectSession }
  | { ok: false; reason: ConnectErrorReason };

const SESSION_FAILURES: Partial<Record<PostrunErrorCode, ConnectErrorReason>> = {
  link_full: 'link_full',
  link_used: 'link_used',
  link_revoked: 'link_revoked',
  not_found: 'link_invalid',
  validation_failed: 'link_invalid',
};

/**
 * Create a connect link and start its sign-in session, so the Nango session is
 * held before the click. Never throws. A refused session maps its API code onto
 * a reason; `connect_session_unavailable` and any other failure is
 * `prepare_failed`.
 */
export async function openConnectSession(
  deps: ConnectSessionDeps,
): Promise<ConnectSessionOutcome> {
  let link: Link;

  try {
    link = await deps.openLink();
  } catch {
    return { ok: false, reason: 'prepare_failed' };
  }

  try {
    return { ok: true, linkId: link.id, session: await deps.startSession(link.id) };
  } catch (error) {
    const reason =
      error instanceof PostrunError && error.code
        ? SESSION_FAILURES[error.code]
        : undefined;

    return { ok: false, reason: reason ?? 'prepare_failed' };
  }
}

/** The Nango grant step. Resolves the `connectionId` (our correlation key), or
 * the typed outcome to surface when the grant did not complete. Never throws —
 * an `AuthError` maps to its outcome, any other rejection to `auth_failed`. */
async function grant(
  authorize: () => Promise<string>,
): Promise<
  { ok: true; connectionId: string } | { ok: false; outcome: ConnectOutcome }
> {
  try {
    return { ok: true, connectionId: await authorize() };
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, outcome: outcomeForAuthError(error) };
    }

    return { ok: false, outcome: failed('auth_failed') };
  }
}

/** Poll (bounded) for the connection THIS grant created — the list is filtered
 * server-side by the Nango `connectionId`, so any returned row is the grant's
 * row. Resolves the row, or `null` if it never appears within the timeout (a
 * slow webhook, not an error). */
async function awaitGrantedConnection(
  deps: ConnectMachineDeps,
  grantId: string,
): Promise<Connection | null> {
  try {
    return await pWaitFor<Connection>(
      async () => {
        const rows = await deps.listByGrantId(grantId);
        const match = rows[0];

        return match ? pWaitFor.resolveWith(match) : false;
      },
      { interval: deps.pollIntervalMs, timeout: deps.pollTimeoutMs },
    );
  } catch (error) {
    if (error instanceof TimeoutError) {
      return null;
    }

    throw error;
  }
}

const SELECT_FAILURES: Partial<Record<PostrunErrorCode, ConnectErrorReason>> = {
  connection_reauth_required: 'reauth_required',
  link_full: 'link_full',
};

/** A new sign-in that reaches no account left to connect: discard its pending
 * connection so nothing half-done stays behind → `nothing_to_connect`. Already
 * gone (`not_found`) counts as discarded; a pick of it still running
 * (`conflict`) → `connected_pending`; any other failure → `select_failed`. */
async function discardUnconnectable(
  deps: ConnectMachineDeps,
  connectionId: string,
): Promise<ConnectOutcome> {
  try {
    await deps.discardPending(connectionId);
  } catch (error) {
    const code = error instanceof PostrunError ? error.code : undefined;

    if (code === 'conflict') {
      return PENDING;
    }

    if (code !== 'not_found') {
      return failed('select_failed');
    }
  }

  return failed('nothing_to_connect');
}

/** Bind a granted PENDING connection: discover → pick → select. Discovery
 * `not_implemented` (the platform binds out-of-band), or no reachable accounts
 * on a reconnect → `connected_pending`; no reachable accounts on a new sign-in →
 * see `discardUnconnectable`; a select that another pick of the same connection is
 * still running (`conflict`) → `connected_pending`; a reauth-required discovery or
 * select → `reauth_required`; a select on a full link → `link_full`; any other
 * select failure → `select_failed`. Never throws a `PostrunError`. */
async function bindPendingConnection(
  deps: ConnectMachineDeps,
  connection: Connection,
): Promise<ConnectOutcome> {
  let accounts: DiscoverableAccount[];

  try {
    accounts = await deps.discoverAccounts(connection.id);
  } catch (error) {
    if (error instanceof PostrunError && error.code === 'not_implemented') {
      return PENDING;
    }

    if (
      error instanceof PostrunError &&
      error.code === 'connection_reauth_required'
    ) {
      return failed('reauth_required');
    }

    throw error;
  }

  if (accounts.length === 0) {
    return deps.reconnecting
      ? PENDING
      : discardUnconnectable(deps, connection.id);
  }

  const chosen = await deps.chooseAccount(accounts);

  try {
    return active(await deps.selectAccount(connection.id, chosen));
  } catch (error) {
    if (error instanceof PostrunError && error.code === 'conflict') {
      return PENDING;
    }

    if (error instanceof PostrunError) {
      const reason = error.code ? SELECT_FAILURES[error.code] : undefined;

      return failed(reason ?? 'select_failed');
    }

    throw error;
  }
}

/**
 * Run the embedded connect flow to a single typed outcome. Never throws.
 */
export async function runEmbeddedConnect(
  deps: ConnectMachineDeps,
): Promise<ConnectOutcome> {
  const granted = await grant(deps.authorize);

  if (!granted.ok) {
    return granted.outcome;
  }

  let connection: Connection | null;

  try {
    connection = await awaitGrantedConnection(deps, granted.connectionId);
  } catch {
    // A polling READ error (not a timeout) means we can't confirm the row landed.
    return failed('connection_not_found');
  }

  // Slow webhook: the grant succeeded but the row isn't visible yet. The host
  // refetches its list, so this is `connected_pending`, not an error. A
  // reconnect leaves the connection unchanged when the user authorized a
  // different platform account, so its row never carries this grant.
  if (connection === null) {
    return deps.reconnecting ? failed('account_not_available') : PENDING;
  }

  // Single-account platforms (and an already-resolved race) land ACTIVE already.
  if (connection.external_account_id !== null) {
    return active(connection);
  }

  try {
    return await bindPendingConnection(deps, connection);
  } catch {
    // A non-`PostrunError` throw mid-bind (e.g. an unexpected network error) is
    // surfaced as a typed failure, never swallowed.
    return failed('select_failed');
  }
}
