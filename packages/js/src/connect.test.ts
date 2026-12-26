import { expect, test } from 'vitest';

import { zConnectionsRedeemBody } from './client/zod.gen';
import {
  createConnectClaim,
  type HostedConnectResult,
  parseConnectMessage,
  parseConnectReturnUrl,
} from './connect';

const CONNECT_CODE = 'a'.repeat(43);

const RESULTS: HostedConnectResult[] = [
  { platform: 'linkedin', status: 'connected_active', connection_id: 'conn_1' },
  { platform: 'x', status: 'not_connected' },
  { platform: 'instagram', status: 'disconnected', connection_id: 'conn_2' },
  { platform: 'tiktok', status: 'error', reason: 'connect_link_expired' },
];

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

test('a popup message from the hosted page reads as one result per network', () => {
  expect(
    parseConnectMessage({ source: 'postrun:connect', results: RESULTS }),
  ).toEqual(RESULTS);
});

test.each([
  ['another source', { source: 'other', results: RESULTS }],
  ['no results', { source: 'postrun:connect', results: [] }],
  ['an unknown status', { source: 'postrun:connect', results: [{ platform: 'x', status: 'done' }] }],
  ['a result with no platform', { source: 'postrun:connect', results: [{ status: 'not_connected' }] }],
  ['not an object', 'postrun:connect'],
])('a message with %s is not a connect result', (_case, data) => {
  expect(parseConnectMessage(data)).toBeNull();
});

test('a return URL keeps its own parameters and reads its results', () => {
  const url = new URL('https://app.example.com/done?tab=accounts#top');
  url.searchParams.set('results', JSON.stringify(RESULTS));

  expect(parseConnectReturnUrl(url.toString())).toEqual(RESULTS);
  expect(parseConnectReturnUrl(url)).toEqual(RESULTS);
});

test.each([
  [
    'a relative path',
    `/settings/accounts?tab=connections&results=${encodeURIComponent(JSON.stringify(RESULTS))}`,
  ],
  [
    'a bare search string',
    `?results=${encodeURIComponent(JSON.stringify(RESULTS))}`,
  ],
])('a return URL passed as %s reads its results', (_case, url) => {
  expect(parseConnectReturnUrl(url)).toEqual(RESULTS);
});

test.each([
  ['no results', 'https://app.example.com/done'],
  ['results that are not JSON', 'https://app.example.com/done?results=%7Bnope'],
  ['an old single status', 'https://app.example.com/done?status=connected_active&connection_id=conn_1'],
  ['a malformed URL', 'http://[::1'],
  ['a non-URL string', 'not a url'],
])('a return URL with %s reads as null', (_case, url) => {
  expect(parseConnectReturnUrl(url)).toBeNull();
});
