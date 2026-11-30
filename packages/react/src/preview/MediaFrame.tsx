'use client';

import type { CSSProperties, ReactNode } from 'react';

import { type MediaClick, type MediaOverlay, MediaOverlayBox } from './media-overlay';
import type { ResolvedMedia } from './types';

export interface MediaFrameProps {
  /** The media drawn in this frame; the overlay is placed over all of it. */
  media: ResolvedMedia;
  /** The frame's width / height as laid out, so the overlay follows the crop. */
  frameAspect: number;
  overlay?: MediaOverlay;
  /** Leave it out for a video with its own controls: clicks belong to them. */
  onClick?: MediaClick;
  /** The photos this tile stands for after it: drawn as "+N", and a click
   * reports the first of them. */
  hidden?: readonly ResolvedMedia[];
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * One cropping frame around a photo or video in any card layout. The frame is a
 * plain box: the media, then (when the host listens) a transparent button over
 * it, then the host's overlay, placed over the whole photo. Overlay elements
 * that take clicks (`pointer-events: auto`) keep them; the rest reach the button.
 */
export function MediaFrame({
  media,
  frameAspect,
  overlay,
  onClick,
  hidden = [],
  style,
  children,
}: MediaFrameProps) {
  const [firstHidden] = hidden;
  const reports = firstHidden ?? media;
  return (
    <div style={{ ...FRAME, ...style }}>
      {children}
      {firstHidden ? <div style={MORE}>{`+${hidden.length}`}</div> : null}
      {onClick ? (
        <button
          type="button"
          aria-label={firstHidden ? `${hidden.length} more photos` : nameOf(media)}
          onClick={() => onClick(reports)}
          style={COVER_BUTTON}
        />
      ) : null}
      <MediaOverlayBox media={media} frameAspect={frameAspect} overlay={overlay} />
    </div>
  );
}

/** A video in a frame keeps its native controls, so only a photo reports
 * clicks. */
export function photoClick(media: ResolvedMedia, onClick: MediaClick | undefined) {
  return media.kind === 'image' ? onClick : undefined;
}

/** The media's own width / height, when its size is known. */
export function naturalAspect(media: Pick<ResolvedMedia, 'width' | 'height'>): number | undefined {
  return media.width && media.height ? media.width / media.height : undefined;
}

const TALLEST_FEED = 4 / 5;
const WIDEST_FEED = 1.91;

/** The frame a feed photo publishes in (Instagram, Facebook): its own shape,
 * kept between 4:5 portrait and 1.91:1 landscape. Square when the size is
 * unknown. */
export function feedAspect(media: Pick<ResolvedMedia, 'width' | 'height'>): number {
  const aspect = naturalAspect(media) ?? 1;
  return Math.min(Math.max(aspect, TALLEST_FEED), WIDEST_FEED);
}

const KIND_NAME: Record<ResolvedMedia['kind'], string> = {
  image: 'Photo',
  video: 'Video',
  gif: 'GIF',
};

function nameOf(media: ResolvedMedia): string {
  return media.alt || KIND_NAME[media.kind];
}

const FRAME: CSSProperties = { position: 'relative', overflow: 'hidden' };

const MORE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(0, 0, 0, 0.45)',
  color: '#fff',
  fontSize: 28,
  fontWeight: 700,
  lineHeight: '34px',
};

/** The frame clips, so the focus ring is drawn inside the button's edge. */
const COVER_BUTTON: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  margin: 0,
  padding: 0,
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  outlineOffset: -3,
};
