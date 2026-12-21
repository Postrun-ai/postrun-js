/*! Adapted from @gobrand/social-previews (https://github.com/go-brand/social-previews).
 * @license MIT. Copyright (c) 2026 Go Brand LLC.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

import type { PreviewTheme } from '../theme';

/** Color scheme of the watch page. A Short's player is always dark. */
export type YouTubeTheme = PreviewTheme;

export const YT_VAR = {
  bg: '--pr-yt-bg',
  text: '--pr-yt-text',
  muted: '--pr-yt-muted',
  border: '--pr-yt-border',
  chip: '--pr-yt-chip',
  inverse: '--pr-yt-inverse',
  link: '--pr-yt-link',
  font: '--pr-yt-font',
} as const;

export function varRef(name: string): string {
  return `var(${name})`;
}

const PALETTE_VARS: Record<string, string> = {
  [YT_VAR.bg]: 'light-dark(#ffffff, #0f0f0f)',
  [YT_VAR.text]: 'light-dark(#0f0f0f, #f1f1f1)',
  [YT_VAR.muted]: 'light-dark(#606060, #aaaaaa)',
  [YT_VAR.border]: 'light-dark(rgba(0,0,0,0.1), rgba(255,255,255,0.2))',
  [YT_VAR.chip]: 'light-dark(rgba(0,0,0,0.05), rgba(255,255,255,0.1))',
  [YT_VAR.inverse]: 'light-dark(#f1f1f1, #0f0f0f)',
  [YT_VAR.link]: 'light-dark(#065fd4, #3ea6ff)',
};

export function paletteVars(): Record<string, string> {
  return PALETTE_VARS;
}

export const YT_FONT = 'Roboto, Arial, sans-serif';

export const YT_CARD_FONT = `var(${YT_VAR.font}, ${YT_FONT})`;
