/** How a card picks light or dark: fixed, the OS (`auto`), or the host page's
 * `color-scheme` (`inherit`). */
export type PreviewTheme = 'light' | 'dark' | 'auto' | 'inherit';

const COLOR_SCHEME = {
  light: 'light',
  dark: 'dark',
  auto: 'light dark',
  inherit: undefined,
} as const satisfies Record<PreviewTheme, string | undefined>;

/** The card's `color-scheme`, which its `light-dark()` palette resolves
 * against. None for `inherit`, so the host's applies. */
export function colorSchemeFor(theme: PreviewTheme) {
  return COLOR_SCHEME[theme];
}
