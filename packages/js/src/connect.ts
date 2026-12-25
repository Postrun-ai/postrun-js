import { nanoid } from 'nanoid';

/**
 * A new `claim` for `connectionsRedeem` (`POST /v1/connect/redeem`): 43 random
 * base64url characters. Make one per connect link and keep it while the page
 * lives. Redeeming the link again with the same claim returns the same session;
 * any other claim gets `connect_link_used`.
 */
export function createConnectClaim(): string {
  return nanoid(43);
}
