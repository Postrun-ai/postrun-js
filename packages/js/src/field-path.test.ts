import { expect, it } from 'vitest';

import { parseFieldPath } from './field-path';

it.each([
  ['variants.0.settings.title', { variantIndex: 0, path: ['settings', 'title'] }],
  ['variants.12.media.3', { variantIndex: 12, path: ['media', '3'] }],
  ['variants.1', { variantIndex: 1, path: [] }],
  ['schedule_at', { variantIndex: null, path: ['schedule_at'] }],
  ['variants', { variantIndex: null, path: ['variants'] }],
  ['', { variantIndex: null, path: [] }],
])('parses %j', (field, expected) => {
  expect(parseFieldPath(field)).toEqual(expected);
});
