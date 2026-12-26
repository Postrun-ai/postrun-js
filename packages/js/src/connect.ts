import { nanoid } from 'nanoid';
import * as z from 'zod';

import { zConnectionsConnectBody } from './client/zod.gen';

/**
 * A new `claim` for `connectionsRedeem` (`POST /v1/connect/redeem`): 43 random
 * base64url characters. Make one per connect link and keep it while the page
 * lives. The first redeem stores the claim, and later redeems of the link must
 * send the same claim or they receive `connect_link_used`; redeeming the same
 * in-progress platform replays its session.
 */
export function createConnectClaim(): string {
  return nanoid(43);
}

const CONNECT_MESSAGE_SOURCE = 'postrun:connect';

const HostedConnectErrorReasonSchema = z.enum([
  'auth_failed',
  'reauth_required',
  'discovery_unsupported',
  'select_failed',
  'facebook_page_content_access_missing',
  'account_not_available',
  'connection_not_found',
  'connect_link_expired',
  'connect_link_used',
  'connect_link_invalid',
]);

const network = { platform: zConnectionsConnectBody.shape.platforms.element };

const HostedConnectResultSchema = z.discriminatedUnion('status', [
  z.object({
    ...network,
    status: z.literal('connected_active'),
    connection_id: z.string(),
  }),
  z.object({
    ...network,
    status: z.literal('connected_pending'),
    connection_id: z.string().optional(),
  }),
  z.object({ ...network, status: z.literal('cancelled') }),
  z.object({ ...network, status: z.literal('not_connected') }),
  z.object({
    ...network,
    status: z.literal('disconnected'),
    connection_id: z.string(),
  }),
  z.object({
    ...network,
    status: z.literal('error'),
    reason: HostedConnectErrorReasonSchema,
    connection_id: z.string().optional(),
  }),
]);

const HostedConnectResultsSchema = z.array(HostedConnectResultSchema).min(1);

const HostedConnectMessageSchema = z.object({
  source: z.literal(CONNECT_MESSAGE_SOURCE),
  results: HostedConnectResultsSchema,
});

/** Why the hosted connect page ended a network in `error`. */
export type HostedConnectErrorReason = z.infer<
  typeof HostedConnectErrorReasonSchema
>;

/**
 * What the hosted connect page reports for one network of the link:
 *
 * - `connected_active`: the connection is active.
 * - `connected_pending`: your user signed in, and the connection waits for an
 *   account to be chosen.
 * - `cancelled`: your user closed the sign-in.
 * - `not_connected`: your user left without connecting this network.
 * - `disconnected`: your user disconnected this connection on the page (only
 *   on a link made with `allow_disconnect: true`).
 * - `error`: the attempt failed; `reason` says why.
 *
 * Treat `connection_id` as a hint: retrieve the connection with
 * `connectionsGet` before you rely on it.
 */
export type HostedConnectResult = z.infer<typeof HostedConnectResultSchema>;

/**
 * Read the results the hosted connect page sends to the page that opened it in
 * a popup. The page sends them to the origin of the link's `return_url`. Pass
 * `event.data` from a `message` event, after you check that `event.origin` is
 * the origin of `hosted_connect_url`. Returns one result per network, in the
 * link's order, or `null` when the data is not a connect result.
 *
 * ```ts
 * window.addEventListener('message', (event) => {
 *   if (event.origin !== new URL(link.hosted_connect_url).origin) return;
 *   const results = parseConnectMessage(event.data);
 *   if (results) refreshConnections();
 * });
 * ```
 */
export function parseConnectMessage(
  data: unknown,
): HostedConnectResult[] | null {
  const parsed = HostedConnectMessageSchema.safeParse(data);
  return parsed.success ? parsed.data.results : null;
}

/**
 * Read the results the hosted connect page adds to `return_url` when it runs
 * in its own tab: the `results` query parameter, a JSON list with one result
 * per network, in the link's order. Returns `null` when the URL carries no
 * valid results.
 */
export function parseConnectReturnUrl(
  url: string | URL,
): HostedConnectResult[] | null {
  let parsedUrl: URL;
  try {
    parsedUrl =
      url instanceof URL ? url : new URL(url, 'https://postrun.invalid');
  } catch {
    return null;
  }

  const raw = parsedUrl.searchParams.get('results');
  if (raw === null) return null;

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }

  const parsed = HostedConnectResultsSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}
