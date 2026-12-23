'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';

import { MediaFrame, naturalAspect, photoClick } from '../MediaFrame';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';

/** X grids up to four photos; five to twenty scroll sideways. */
const MAX_GRID = 4;

/** to-tweet's fallback size when an asset's dimensions are unknown (3:2). */
const UNKNOWN_ASPECT = 3 / 2;

/** X crops a taller photo to 3:4 in the feed:
 * https://www.macrumors.com/2021/05/05/twitter-larger-image-previews-ios/ */
const TALLEST_PHOTO = 3 / 4;

export interface XMediaProps {
  media: readonly ReadyMedia[];
  overlay?: MediaOverlay;
  onClick?: MediaClick;
}

/**
 * X's media, without react-tweet's links to the post's x.com page (a draft has
 * none): one item at its own shape (a photo no taller than 3:4), else a 16:9 box
 * split into two halves, a tall cell beside two, or four quarters; five or more
 * photos are a sideways row of cards.
 */
export function XMedia({ media, overlay, onClick }: XMediaProps) {
  const [first] = media;
  if (!first) {
    return null;
  }

  if (media.length > MAX_GRID) {
    return <XCarousel media={media} overlay={overlay} onClick={onClick} />;
  }

  if (media.length === 1) {
    const natural = naturalAspect(first) ?? UNKNOWN_ASPECT;
    const aspect = first.kind === 'image' ? Math.max(natural, TALLEST_PHOTO) : natural;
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
      <div style={{ ...GRID, gridTemplateRows: media.length > 2 ? '1fr 1fr' : '1fr' }}>
        {media.map((item, index) => {
          const spansRows = media.length === 3 && index === 0;
          const fullHeight = media.length === 2 || spansRows;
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

/** Measured on x.com: 4:5 cards with 8px corners, 4px apart. */
const CARD_ASPECT = 4 / 5;

/** react-tweet's 16px padding, the 40px avatar and the 12px gap beside it. The
 * row bleeds to the card's edges, and each stop puts a photo where the text
 * starts, so the one before peeks in on the left. */
const TEXT_START = 16 + 40 + 12;
const PADDING_END = 16;

/** The row of photo cards (Embla drags and snaps it), with X's round arrows on
 * hover. */
function XCarousel({ media, overlay, onClick }: XMediaProps) {
  const [viewportRef, embla] = useEmblaCarousel({ align: () => TEXT_START });
  const [can, setCan] = useState({ prev: false, next: false });

  useEffect(() => {
    if (!embla) {
      return;
    }
    const sync = () => setCan({ prev: embla.canScrollPrev(), next: embla.canScrollNext() });
    sync();
    embla.on('select', sync).on('reInit', sync);
    return () => {
      embla.off('select', sync).off('reInit', sync);
    };
  }, [embla]);

  return (
    <div
      data-pr-x-carousel=""
      role="group"
      aria-roledescription="carousel"
      aria-label="Photos"
      style={BLEED}
    >
      <style>{ARROWS_ON_HOVER}</style>
      <div ref={viewportRef} style={{ overflow: 'hidden' }}>
        <div style={TRACK}>
          {media.map((item, index) => (
            <MediaFrame
              key={`${item.id}-${index}`}
              media={item}
              frameAspect={CARD_ASPECT}
              overlay={overlay}
              onClick={photoClick(item, onClick)}
              // Embla reads the last card's end margin as the room left after it.
              style={index === media.length - 1 ? LAST_CARD : CARD}
            >
              <MediaElement item={item} />
            </MediaFrame>
          ))}
        </div>
      </div>
      {can.prev ? (
        <button
          type="button"
          aria-label="Previous"
          data-pr-x-arrow=""
          onClick={() => embla?.scrollPrev()}
          style={{ ...ARROW, left: TEXT_START + 3 }}
        >
          <LuArrowLeft size={24} aria-hidden />
        </button>
      ) : null}
      {can.next ? (
        <button
          type="button"
          aria-label="Next"
          data-pr-x-arrow=""
          onClick={() => embla?.scrollNext()}
          style={{ ...ARROW, right: PADDING_END + 3 }}
        >
          <LuArrowRight size={24} aria-hidden />
        </button>
      ) : null}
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

const BLEED: CSSProperties = {
  position: 'relative',
  marginTop: '0.75rem',
  marginLeft: -TEXT_START,
  marginRight: -PADDING_END,
};

const TRACK: CSSProperties = { display: 'flex', gap: 4, paddingLeft: TEXT_START };

/** 58% of the row past the text start: a 307px card in X's 600px column. */
const CARD: CSSProperties = {
  flex: '0 0 58%',
  aspectRatio: CARD_ASPECT,
  boxSizing: 'border-box',
  border: 'var(--tweet-border)',
  borderRadius: 8,
};

const LAST_CARD: CSSProperties = { ...CARD, marginRight: PADDING_END };

const ARROW: CSSProperties = {
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 36,
  height: 36,
  padding: 0,
  border: 0,
  borderRadius: '50%',
  background: 'rgba(15, 20, 25, 0.75)',
  color: '#fff',
  cursor: 'pointer',
};

/** Inline styles can't say :hover, so the arrows' opacity lives here. */
const ARROWS_ON_HOVER = `[data-pr-x-arrow] { opacity: 0; transition: opacity 0.2s; }
[data-pr-x-carousel]:hover [data-pr-x-arrow],
[data-pr-x-carousel]:focus-within [data-pr-x-arrow] { opacity: 1; }`;

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};
