import { afterEach, expect, test, vi } from 'vitest';

import { createPostrunClient } from './client';
import { mediaList, postsList, profilesList } from './client/sdk.gen';
import { PostrunError, PostrunNetworkError } from './errors';

afterEach(() => vi.unstubAllGlobals());

function recordFetch(status = 200, body: unknown = {}) {
  const calls: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      calls.push(request);
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return calls;
}

function client() {
  return createPostrunClient({
    getToken: () => 'tok',
    baseUrl: 'https://api.test/v1',
  });
}

test('throws a typed PostrunError on a failed request (throwOnError + interceptor)', async () => {
  recordFetch(404, {
    type: 'https://docs.postrun.ai/errors/not_found',
    title: 'The requested resource was not found.',
    status: 404,
    code: 'not_found',
    detail: 'No profile with that id.',
  });

  const error = await profilesList({ client: client() }).catch(
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(PostrunError);
  if (error instanceof PostrunError) {
    expect(error.status).toBe(404);
    expect(error.code).toBe('not_found');
    expect(error.message).toBe('No profile with that id.');
  }
});

test('interceptor populates code, request_id and fieldErrors from the problem body', async () => {
  recordFetch(422, {
    type: 'https://docs.postrun.ai/errors/validation_failed',
    title: 'The request body failed validation.',
    status: 422,
    code: 'validation_failed',
    detail: 'One or more fields are invalid.',
    request_id: 'req_xyz789',
    errors: [
      {
        field: 'limit',
        code: 'invalid_value',
        detail: 'Must be ≤ 100.',
        display_error: 'Ask for 100 items or fewer.',
      },
    ],
  });

  const error = await profilesList({ client: client() }).catch(
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(PostrunError);
  if (error instanceof PostrunError) {
    expect(error.status).toBe(422);
    expect(error.code).toBe('validation_failed');
    expect(error.request_id).toBe('req_xyz789');
    expect(error.fieldErrors).toEqual([
      {
        field: 'limit',
        code: 'invalid_value',
        detail: 'Must be ≤ 100.',
        display_error: 'Ask for 100 items or fewer.',
      },
    ]);
  }
});

test.each([
  ['profilesList', profilesList],
  ['mediaList', mediaList],
  ['postsList', postsList],
] as const)(
  '%s sends the metadata filter as one JSON query value',
  async (_name, list) => {
    const calls = recordFetch();

    await list({
      client: client(),
      query: { metadata: { client: 'acme', n: 3, vip: true } },
    });

    // The API JSON-parses `metadata` and keeps scalar types (`n: 3` matches a
    // stored number). Bracket or form keys (`client=acme&n=3`) never reach it
    // as `metadata`, so the filter would be silently dropped.
    const url = new URL(calls[0]!.url);
    expect([...url.searchParams.keys()]).toEqual(['metadata']);
    expect(url.searchParams.get('metadata')).toBe(
      '{"client":"acme","n":3,"vip":true}',
    );
  },
);

test('serializes an array query param (variant_status) as repeated params, not JSON', async () => {
  const calls = recordFetch(200, {
    object: 'list',
    data: [],
    total: 0,
    limit: 20,
    offset: 0,
    has_more: false,
  });

  await postsList({
    client: client(),
    query: { variant_status: ['scheduled', 'failed'] },
  });

  const url = new URL(calls[0]!.url);
  // The API parses `variant_status` as repeated query params (`.in(...)`); a single
  // JSON-encoded value (`variant_status=["scheduled","failed"]`) would fail validation.
  expect(url.searchParams.getAll('variant_status')).toEqual(['scheduled', 'failed']);
  expect(url.search).not.toContain('%5B'); // no `[` — not JSON-encoded
});

test('serializes scalar query params normally', async () => {
  const calls = recordFetch();

  await profilesList({
    client: client(),
    query: { limit: 5, external_id: 'ext_1' },
  });

  const url = new URL(calls[0]!.url);
  expect(url.searchParams.get('limit')).toBe('5');
  expect(url.searchParams.get('external_id')).toBe('ext_1');
});

test('PostrunError extracts the message (detail) and code from the RFC 9457 body', () => {
  // The real wire body per the API's `encodeProblem`: RFC 9457, message in `detail`.
  const error = new PostrunError(404, {
    type: 'https://docs.postrun.ai/errors/not_found',
    title: 'The requested resource was not found.',
    status: 404,
    code: 'not_found',
    detail: 'No profile with that id.',
  });

  expect(error.message).toBe('No profile with that id.');
  expect(error.code).toBe('not_found');
  expect(error.status).toBe(404);
});

test('a fetch that never gets a response throws PostrunNetworkError, not PostrunError', async () => {
  const offline = new TypeError('Failed to fetch');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw offline;
    }),
  );

  const error = await profilesList({ client: client() }).catch(
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(PostrunNetworkError);
  expect(error).not.toBeInstanceOf(PostrunError);
  if (error instanceof PostrunNetworkError) {
    expect(error.cause).toBe(offline);
  }
});

test('a 500 response still throws PostrunError', async () => {
  recordFetch(500, { code: 'internal_error', detail: 'boom' });

  const error = await profilesList({ client: client() }).catch(
    (caught: unknown) => caught,
  );

  expect(error).toBeInstanceOf(PostrunError);
  expect(error).not.toBeInstanceOf(PostrunNetworkError);
});
