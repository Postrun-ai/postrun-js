'use client';

import type { CSSProperties } from 'react';

import { MediaFrame, naturalAspect, photoClick } from '../MediaFrame';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';

/** X takes up to 20 photos or one video; this grid lays out the first four. */
const MAX_MEDIA = 4;

/** to-tweet's fallback size when an asset's dimensions are unknown (3:2). */
const UNKNOWN_ASPECT = 3 / 2;

export interface XMediaProps {
  media: readonly ReadyMedia[];
  overlay?: MediaOverlay;
  onClick?: MediaClick;
}

/**
 * X's media grid, without react-tweet's links to the post's x.com page (a draft
 * has none): one item at its own shape, else a 16:9 box split into two halves, a
 * tall cell beside two, or four quarters.
 */
export function XMedia({ media, overlay, onClick }: XMediaProps) {
  const shown = media.slice(0, MAX_MEDIA);
  const [first] = shown;
  if (!first) {
    return null;
  }

  if (shown.length === 1) {
    const aspect = naturalAspect(first) ?? UNKNOWN_ASPECT;
    return (
      <div style={ROUNDED}>
        <MediaFrame
          media={first}
          frameAspect={aspect}
          overlay={overlay}
          onClick={photoClick(first, onClick)}
          style={{ aspectRatio: aspect }}
        >
          <MediaElement item={first} />
        </MediaFrame>
      </div>
    );
  }

  return (
    <div style={ROUNDED}>
      <div style={{ ...GRID, gridTemplateRows: shown.length > 2 ? '1fr 1fr' : '1fr' }}>
        {shown.map((item, index) => {
          const spansRows = shown.length === 3 && index === 0;
          const fullHeight = shown.length === 2 || spansRows;
          return (
            <MediaFrame
              key={`${item.id}-${index}`}
              media={item}
              frameAspect={fullHeight ? 8 / 9 : 16 / 9}
              overlay={overlay}
              onClick={photoClick(item, onClick)}
              style={spansRows ? SPAN_ROWS : undefined}
            >
              <MediaElement item={item} />
            </MediaFrame>
          );
        })}
      </div>
    </div>
  );
}

/** A video shows its first frame: the rendition is a video file, not a poster. */
function MediaElement({ item }: { item: ReadyMedia }) {
  if (item.kind === 'image') {
    return <img src={item.src} alt={item.alt || 'Image'} style={FILL} />;
  }
  return <video src={item.src} controls playsInline preload="metadata" style={FILL} />;
}

const ROUNDED: CSSProperties = {
  marginTop: '0.75rem',
  border: 'var(--tweet-border)',
  borderRadius: 16,
  overflow: 'hidden',
};

const GRID: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 2,
  aspectRatio: '16 / 9',
};

const SPAN_ROWS: CSSProperties = { gridRow: 'span 2' };

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};
