import type { CSSProperties } from 'react';

import { type PreviewTheme, colorSchemeFor } from '../theme';

/**
 * Facebook card theming, the same way every card themes: the palette is CSS
 * `light-dark()` pairs and the card sets `color-scheme`. `inherit` sets none, so
 * the card follows the host page's `color-scheme`. Colors are Facebook's own
 * (`--primary-text`, `--secondary-text`, `--blue-link`, …).
 */
export type FacebookTheme = PreviewTheme;

export const FB = {
  bg: 'var(--pr-fb-bg)',
  text: 'var(--pr-fb-text)',
  muted: 'var(--pr-fb-muted)',
  divider: 'var(--pr-fb-divider)',
  link: 'var(--pr-fb-link)',
  surface: 'var(--pr-fb-surface)',
} as const;

const PALETTE = {
  '--pr-fb-bg': 'light-dark(#ffffff, #242526)',
  '--pr-fb-text': 'light-dark(#050505, #e4e6eb)',
  '--pr-fb-muted': 'light-dark(#65676b, #b0b3b8)',
  '--pr-fb-divider': 'light-dark(#ced0d4, #3e4042)',
  '--pr-fb-link': 'light-dark(#0064d1, #4599ff)',
  '--pr-fb-surface': 'light-dark(#f0f2f5, #3a3b3c)',
};

export function themeStyle(theme: FacebookTheme): CSSProperties {
  return { ...PALETTE, colorScheme: colorSchemeFor(theme) };
}

/** Media filling its cropping frame. */
export const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
};

export const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
