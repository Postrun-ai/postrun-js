'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

import { MediaFrame, feedAspect, photoClick } from '../MediaFrame';
import { MediaPlaceholder } from '../MediaPlaceholder';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';
import { IG_VAR, varRef } from './theme';

/**
 * The Instagram feed media: one edge-to-edge image/video, or a swipeable
 * carousel (Embla — real drag) with a "n/N" pill top-right and the bottom dots.
 * It is cropped as it will publish: in the first photo's shape, kept between
 * 4:5 and 1.91:1, for every slide. Pixels are shown unmodified; with no pixels
 * yet the frame is square.
 */
export interface FeedMediaProps {
  media: readonly ReadyMedia[];
  /** Media is referenced but its pixels aren't resolved yet (still processing). */
  pending?: boolean;
  overlay?: MediaOverlay;
  onClick?: MediaClick;
}

export function FeedMedia({ media, pending = false, overlay, onClick }: FeedMediaProps) {
  const [first] = media;
  if (!first) {
    return (
      <div style={{ ...frameStyle, aspectRatio: 1 }}>
        <MediaPlaceholder
          label={pending ? 'Processing media…' : 'No media yet'}
          color={varRef(IG_VAR.muted)}
          background={EMPTY_BG}
          shimmer={pending}
        />
      </div>
    );
  }
  const aspect = feedAspect(first);
  if (media.length > 1) {
    return <Carousel media={media} aspect={aspect} overlay={overlay} onClick={onClick} />;
  }
  return (
    <MediaFrame
      media={first}
      frameAspect={aspect}
      overlay={overlay}
      onClick={photoClick(first, onClick)}
      style={{ ...frameStyle, aspectRatio: aspect }}
    >
      <Tile item={first} />
    </MediaFrame>
  );
}

function Tile({ item }: { item: ReadyMedia }) {
  if (item.kind === 'video') {
    return (
      <video src={item.src} controls style={mediaStyle} />
    );
  }
  return <img src={item.src} alt={item.alt ?? ''} style={mediaStyle} />;
}

function Carousel({
  media,
  aspect,
  overlay,
  onClick,
}: Omit<FeedMediaProps, 'pending'> & { aspect: number }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: 'start' });
  const [selected, setSelected] = useState(0);

  const sync = useCallback((api: NonNullable<typeof emblaApi>) => {
    setSelected(api.selectedScrollSnap());
  }, []);

  useEffect(() => {
    if (!emblaApi) {
      return;
    }
    sync(emblaApi);
    emblaApi.on('select', sync).on('reInit', sync);
    return () => {
      emblaApi.off('select', sync).off('reInit', sync);
    };
  }, [emblaApi, sync]);

  return (
    <div style={{ ...frameStyle, aspectRatio: aspect }}>
      <div ref={emblaRef} style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', height: '100%' }}>
          {media.map((item, index) => (
            <MediaFrame
              key={`${item.id}-${index}`}
              media={item}
              frameAspect={aspect}
              overlay={overlay}
              onClick={photoClick(item, onClick)}
              style={slideStyle}
            >
              <Tile item={item} />
            </MediaFrame>
          ))}
        </div>
      </div>
      <div style={pillStyle}>
        {selected + 1}/{media.length}
      </div>
      <div style={dotsStyle}>
        {media.map((item, i) => (
          <span
            key={`dot-${item.id}-${i}`}
            style={{ ...dotStyle, opacity: i === selected ? 1 : 0.5 }}
          />
        ))}
      </div>
    </div>
  );
}

/** Instagram's own media-loading grey (theme-aware). It is also the frame fill:
 * media is `object-fit: cover`, so the frame only shows before pixels land, and
 * black there flashed dark on a light card. */
const EMPTY_BG = 'light-dark(#efefef, #1c1c1c)';

const frameStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  background: EMPTY_BG,
  overflow: 'hidden',
};

const mediaStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

const slideStyle: CSSProperties = {
  position: 'relative',
  flex: '0 0 100%',
  minWidth: 0,
  height: '100%',
};

const pillStyle: CSSProperties = {
  position: 'absolute',
  top: 12,
  right: 12,
  background: 'rgba(0,0,0,0.6)',
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
  padding: '2px 9px',
  borderRadius: 999,
};

const dotsStyle: CSSProperties = {
  position: 'absolute',
  bottom: 10,
  left: '50%',
  transform: 'translateX(-50%)',
  display: 'flex',
  gap: 4,
};

const dotStyle: CSSProperties = {
  width: 6,
  height: 6,
  borderRadius: '50%',
  background: '#fff',
};
