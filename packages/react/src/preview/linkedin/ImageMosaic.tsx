import type { CSSProperties } from 'react';

import { MediaFrame, naturalAspect } from '../MediaFrame';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';

/**
 * LinkedIn's photo layouts (help article 100983), edge to edge with 2px gutters:
 * one photo kept between 4:5 and 3:1; two side by side; from three on the first
 * photo leads. A landscape first photo spans the top with the rest in a row
 * below it; a portrait or square one takes the left column with the rest stacked
 * beside it.
 * Four tiles at most, the last dimmed with "+N" for the photos it hides.
 */

const MAX_TILES = 4;

/** The feed's 552 × 272 box for two photos, kept as a shape so it scales. */
const PAIR_ASPECT = 552 / 272;

/** A first photo at least this wide goes on top; a narrower one on the left. */
const TOP_FROM_ASPECT = 4 / 3;
const WIDEST = 3;
const TALLEST_SINGLE = 4 / 5;
const SIZELESS_TOP = 3 / 2;

interface Tile {
  /** The tile's width / height, so the overlay follows the crop. */
  aspect: number;
  style?: CSSProperties;
}

interface Layout {
  grid: CSSProperties;
  tiles: Tile[];
}

const GRID: CSSProperties = { display: 'grid', gap: 2, overflow: 'hidden' };

const SQUARE: Tile = { aspect: 1, style: { aspectRatio: 1 } };

function sideBySide(): Layout {
  const half: Tile = { aspect: PAIR_ASPECT / 2 };
  return {
    grid: { ...GRID, gridTemplateColumns: '1fr 1fr', aspectRatio: PAIR_ASPECT },
    tiles: [half, half],
  };
}

function firstOnTop(firstAspect: number, rest: number): Layout {
  const aspect = Math.min(Math.max(firstAspect, TOP_FROM_ASPECT), WIDEST);
  return {
    grid: { ...GRID, gridTemplateColumns: `repeat(${rest}, 1fr)` },
    tiles: [
      { aspect, style: { gridColumn: '1 / -1', aspectRatio: aspect } },
      ...Array<Tile>(rest).fill(SQUARE),
    ],
  };
}

/** Two thirds of the width on the left; square tiles stacked in the last third. */
function firstOnLeft(rest: number): Layout {
  return {
    grid: {
      ...GRID,
      gridTemplateColumns: '2fr 1fr',
      gridTemplateRows: `repeat(${rest}, 1fr)`,
      aspectRatio: 3 / rest,
    },
    tiles: [
      { aspect: 2 / rest, style: { gridRow: '1 / -1' } },
      ...Array<Tile>(rest).fill({ aspect: 1 }),
    ],
  };
}

function layoutOf(tiles: readonly ReadyMedia[]): Layout {
  const [first] = tiles;
  if (!first || tiles.length === 2) {
    return sideBySide();
  }
  const firstAspect = naturalAspect(first) ?? SIZELESS_TOP;
  const rest = tiles.length - 1;
  return firstAspect >= TOP_FROM_ASPECT ? firstOnTop(firstAspect, rest) : firstOnLeft(rest);
}

const IMG_STYLE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
};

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
    const natural = naturalAspect(only);
    const aspect = natural && Math.min(Math.max(natural, TALLEST_SINGLE), WIDEST);
    return (
      <MediaFrame media={only} frameAspect={aspect ?? 1} overlay={overlay} onClick={onClick}>
        <img
          src={only.src}
          alt={only.alt ?? ''}
          style={{
            width: '100%',
            height: 'auto',
            display: 'block',
            aspectRatio: aspect,
            objectFit: 'cover',
          }}
        />
      </MediaFrame>
    );
  }

  const shown = media.slice(0, MAX_TILES);
  const hidden = media.slice(MAX_TILES);
  const layout = layoutOf(shown);

  return (
    <div style={layout.grid}>
      {shown.map((item, index) => (
        <MediaFrame
          key={`${item.id}-${index}`}
          media={item}
          frameAspect={layout.tiles[index]?.aspect ?? 1}
          overlay={overlay}
          onClick={onClick}
          hidden={index === MAX_TILES - 1 ? hidden : undefined}
          style={layout.tiles[index]?.style}
        >
          <img src={item.src} alt={item.alt ?? ''} style={IMG_STYLE} />
        </MediaFrame>
      ))}
    </div>
  );
}
