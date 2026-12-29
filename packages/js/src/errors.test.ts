import { expectTypeOf, expect, test } from 'vitest';

import { PostrunError } from './errors';
import type { ErrorCode } from './client/types.gen';

/** A representative RFC 9457 body the API's `encodeProblem` emits. */
const sampleProblem = {
  type: 'https://docs.postrun.ai/errors/validation_failed',
  title: 'The request body failed validation.',
  status: 422,
  code: 'validation_failed',
  detail: 'One or more fields are invalid.',
  request_id: 'req_abc123',
  errors: [
    {
      field: 'variants.0.platform',
      code: 'invalid_value',
      detail: 'Unknown platform.',
      display_error: 'Choose a supported platform.',
    },
    {
      field: 'profile_id',
      code: 'invalid_field',
      detail: 'Expected string.',
      display_error: 'Choose a profile.',
    },
  ],
};

test('PostrunError populates code, request_id and fieldErrors from an RFC 9457 body', () => {
  const error = new PostrunError(422, sampleProblem);

  expect(error.status).toBe(422);
  expect(error.code).toBe('validation_failed');
  expect(error.request_id).toBe('req_abc123');
  expect(error.message).toBe('One or more fields are invalid.');
  expect(error.fieldErrors).toEqual(sampleProblem.errors);
});

test('PostrunError.code is the typed closed union (narrows on a literal)', () => {
  const error = new PostrunError(404, {
    code: 'not_found',
    detail: 'No profile with that id.',
  });

  // The compile-time guarantee: `code` is the closed union, not bare `string`.
  expectTypeOf(error.code).toEqualTypeOf<ErrorCode | undefined>();

  if (error.code === 'not_found') {
    expect(error.code).toBe('not_found');
  } else {
    throw new Error('expected the not_found branch to narrow');
  }
});

test('PostrunError leaves code undefined for an unknown code (no swallowed surprise)', () => {
  const error = new PostrunError(500, { code: 'totally_made_up', detail: 'boom' });

  expect(error.code).toBeUndefined();
  expect(error.message).toBe('boom');
});

test('PostrunError tolerates the RFC `instance` as the request id', () => {
  const error = new PostrunError(409, {
    code: 'conflict',
    detail: 'Already exists.',
    instance: 'req_from_instance',
  });

  expect(error.request_id).toBe('req_from_instance');
});

test('PostrunError keeps the field errors it can type when one has an unknown code', () => {
  const error = new PostrunError(422, {
    ...sampleProblem,
    errors: [
      { field: 'limit', code: 'from_a_newer_api', detail: 'x', display_error: 'x' },
      sampleProblem.errors[0],
    ],
  });

  expect(error.code).toBe('validation_failed');
  expect(error.fieldErrors).toEqual([sampleProblem.errors[0]]);
});

test('PostrunError keeps the rest of a body with a source from a newer API', () => {
  const error = new PostrunError(409, {
    code: 'media_in_use',
    detail: 'In use.',
    post_ids: ['post_1'],
    source: { platform: 'a_newer_network' },
  });

  expect(error.message).toBe('In use.');
  expect(error.problem?.post_ids).toEqual(['post_1']);
});

test('PostrunError defaults fieldErrors to an empty array when absent', () => {
  const error = new PostrunError(403, { code: 'forbidden', detail: 'Nope.' });

  expect(error.fieldErrors).toEqual([]);
});

test('PostrunError surfaces display_error on a 422 and on each field error', () => {
  const error = new PostrunError(422, {
    code: 'validation_failed',
    detail: 'variants.0.body: Body exceeds 280 characters.',
    display_error: "Some details aren't valid. Check the highlighted fields.",
    errors: [
      {
        field: 'variants.0.body',
        code: 'body_too_long',
        detail: 'Body exceeds 280 characters.',
        display_error: 'This post is too long for X.',
      },
    ],
  });

  expect(error.displayError).toBe(
    "Some details aren't valid. Check the highlighted fields.",
  );
  expect(error.fieldErrors[0]?.display_error).toBe('This post is too long for X.');
});

test('PostrunError surfaces display_error on a 409', () => {
  const error = new PostrunError(409, {
    code: 'conflict',
    detail: 'external_id "acme" is already used by prof_1.',
    display_error: 'That already exists.',
  });

  expect(error.displayError).toBe('That already exists.');
  expect(error.message).toBe('external_id "acme" is already used by prof_1.');
});
