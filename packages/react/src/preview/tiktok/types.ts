import type { MediaResource, TikTokCreatorInfo } from '@postrun/js';
import type { CSSProperties, ReactNode } from 'react';

import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { TikTokPreviewVariant } from '../types';

/**
 * Public props for the TikTok post preview — a faithful render of how a post will
 * look on TikTok, driven straight from our Post object plus the live creator info
 * the Content-Posting policy requires the publishing UI to show.
 *
 * The component is presentational: the host collects the variant + creator info
 * (via `useTikTokCreatorInfo`) + resolves media pixels, and passes them in. Later
 * chunks add the editable caption + the consent-gated Post button.
 */
export interface TikTokPostPreviewProps {
  /** The TikTok variant — either a compose-time write variant or a fetched read
   * variant (both carry the typed settings/body the card renders). */
  variant: TikTokPreviewVariant;
  /** Live creator info (nickname/avatar, audience options, interaction flags) —
   * The authoritative creator identity shown on the card. */
  creatorInfo: TikTokCreatorInfo;
  /** Uploaded assets to resolve a compose variant's media ids against (e.g.
   * `useMediaUpload().ready`); a read variant carries its own inline. */
  media?: readonly MediaResource[];
  /** Drawn over the video or each photo, placed over the whole photo (pins,
   * badges). */
  mediaOverlay?: MediaOverlay;
  /** A click or Enter on the video or a photo (not on the caption or the rail). */
  onMediaClick?: MediaClick;
  /** Show the rail's icons without TikTok's "‑‑‑" count placeholders. */
  hideCounts?: boolean;
  /** Class on the element that holds the phone frame: your hook for sizing. */
  className?: string;
  /** Inline styles on that element. */
  style?: CSSProperties;
  /** Render inside a shadow root, so the page's CSS can't reach the card and
   * the card's can't leak out. Default true. Set false when your own CSS must
   * style parts you pass as children. */
  isolated?: boolean;
}

/** Props for `<TikTokPreviewRoot>`: the preview's props plus the parts to
 * render, in order (ours, yours, or a mix). */
export interface TikTokPreviewRootProps extends TikTokPostPreviewProps {
  children: ReactNode;
}
