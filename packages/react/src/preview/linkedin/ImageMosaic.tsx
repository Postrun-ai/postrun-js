import type { CSSProperties } from 'react';

import { MediaFrame, naturalAspect } from '../MediaFrame';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';

/**
 * LinkedIn's image layout: a single full-bleed image, or the 2/3/4 mosaic with a
 * "+N" overlay on the fourth tile when there are more than four. Edge-to-edge,
 * 2px gutters — matching the in-feed look.
 */

const MAX_TILES = 4;

/** The feed's 552 × 272 mosaic, kept as a shape so it scales with the card. */
const MOSAIC_ASPECT = 552 / 272;

const GRID_BASE: CSSProperties = {
  display: 'grid',
  gap: 2,
  aspectRatio: MOSAIC_ASPECT,
  overflow: 'hidden',
};

/** Grid template for a given visible-tile count (2, 3 or 4). */
function gridStyle(tiles: number): CSSProperties {
  if (tiles === 2) {
    return { ...GRID_BASE, gridTemplateColumns: '1fr 1fr' };
  }
  if (tiles === 3) {
    // One tall image on the left, two stacked on the right.
    return {
      ...GRID_BASE,
      gridTemplateColumns: '1fr 1fr',
      gridTemplateRows: '1fr 1fr',
      gridTemplateAreas: '"a b" "a c"',
    };
  }
  return {
    ...GRID_BASE,
    gridTemplateColumns: '1fr 1fr',
    gridTemplateRows: '1fr 1fr',
  };
}

/** A tile's width / height: full-height tiles are half the mosaic's width. */
function tileAspect(tiles: number, index: number): number {
  const fullHeight = tiles === 2 || (tiles === 3 && index === 0);
  return fullHeight ? MOSAIC_ASPECT / 2 : MOSAIC_ASPECT;
}

const IMG_STYLE: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
};

const AREAS = ['a', 'b', 'c'];

export interface ImageMosaicProps {
  media: readonly ReadyMedia[];
  overlay?: MediaOverlay;
  onClick?: MediaClick;
}

export function ImageMosaic({ media, overlay, onClick }: ImageMosaicProps) {
  const [only] = media;
  if (!only) {
    return null;
  }

  if (media.length === 1) {
    // The natural aspect ratio, when known, sets the row's height before the
    // pixels load (zero layout shift), and the image is shown uncropped.
    const aspect = naturalAspect(only);
    return (
      <MediaFrame media={only} frameAspect={aspect ?? 1} overlay={overlay} onClick={onClick}>
        <img
          src={only.src}
          alt={only.alt ?? ''}
          style={{ width: '100%', height: 'auto', display: 'block', aspectRatio: aspect }}
        />
      </MediaFrame>
    );
  }

  const tiles = media.slice(0, MAX_TILES);
  const hidden = media.slice(MAX_TILES);

  return (
    <div style={gridStyle(tiles.length)}>
      {tiles.map((item, index) => (
        <MediaFrame
          key={`${item.id}-${index}`}
          media={item}
          frameAspect={tileAspect(tiles.length, index)}
          overlay={overlay}
          onClick={onClick}
          hidden={index === MAX_TILES - 1 ? hidden : undefined}
          style={{ gridArea: tiles.length === 3 ? AREAS[index] : undefined }}
        >
          <img src={item.src} alt={item.alt ?? ''} style={IMG_STYLE} />
        </MediaFrame>
      ))}
    </div>
  );
}
