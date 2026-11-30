'use client';

import type { CSSProperties } from 'react';

import { ExpandableText } from '../ExpandableText';
import { CaptionTokens } from '../CaptionTokens';

/**
 * The post description as TikTok renders it over the media: plain white body with
 * #hashtags and @mentions tinted in TikTok's link color, line breaks preserved.
 * Folds at two lines with the shared "… more" that expands to the FULL
 * caption (no inner scrollbar) — so the reviewer can read the entire to-be-posted
 * content in the preview (nothing is hidden from the reviewer). The full text is also always in
 * the editable caption field.
 */

/** TikTok's description link color for hashtags/mentions. */
const LINK_COLOR = '#8ab4ff';

export function Caption({ body }: { body: string }) {
  return (
    <ExpandableText
      text={body}
      render={(shown) => <CaptionTokens network="tiktok" text={shown} color={LINK_COLOR} />}
      lines={2}
      toggleColor="rgba(255,255,255,0.82)"
      style={wrapStyle}
    />
  );
}

const wrapStyle: CSSProperties = {
  fontSize: 14,
  lineHeight: 1.35,
};
