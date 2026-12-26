import { expect, test } from 'vitest';

import { zConnectionsRedeemBody } from './client/zod.gen';
import { createConnectClaim } from './connect';

const CONNECT_CODE = 'a'.repeat(43);

test('a claim is a redeem body the API accepts', () => {
  const body = {
    connect_code: CONNECT_CODE,
    claim: createConnectClaim(),
    platform: 'x',
  };

  expect(zConnectionsRedeemBody.safeParse(body).success).toBe(true);
});

test('each claim is new', () => {
  expect(createConnectClaim()).not.toBe(createConnectClaim());
});
