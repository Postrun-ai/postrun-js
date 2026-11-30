import { describe, expect, it } from 'vitest';

import { colorSchemeFor } from './theme';

describe('colorSchemeFor', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['auto', 'light dark'],
    ['inherit', undefined],
  ] as const)('gives %s cards the color-scheme %s', (theme, scheme) => {
    expect(colorSchemeFor(theme)).toBe(scheme);
  });
});
