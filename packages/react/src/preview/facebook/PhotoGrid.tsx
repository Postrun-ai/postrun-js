import type { CSSProperties } from 'react';

import { MediaFrame, feedAspect } from '../MediaFrame';
import type { ReadyMedia } from '../types';
import { useFacebookPreview } from './context';
import { FILL } from './theme';

/**
 * Facebook's photo layouts on a 6-column grid, 2px apart: one photo full width
 * (between 4:5 and 1.91:1), two square halves, one wide on top of two or three
 * squares, and from five on two over three with "+N" dimming the fifth.
 */

interface TileShape {
  span: number;
  aspect: number;
}

const MAX_TILES = 5;
const HALF: TileShape = { span: 3, aspect: 1 };
const THIRD: TileShape = { span: 2, aspect: 1 };
const WIDE_TOP: TileShape = { span: 6, aspect: 3 / 2 };

function tileShape(photo: ReadyMedia, index: number, count: number): TileShape {
  if (count === 1) {
    return { span: 6, aspect: feedAspect(photo) };
  }
  if (count === 2) {
    return HALF;
  }
  if (count === MAX_TILES) {
    return index < 2 ? HALF : THIRD;
  }
  if (index === 0) {
    return WIDE_TOP;
  }
  return count === 3 ? HALF : THIRD;
}

export function PhotoGrid({ photos }: { photos: readonly ReadyMedia[] }) {
  const { mediaOverlay, onMediaClick } = useFacebookPreview();
  const visible = photos.slice(0, MAX_TILES);
  const hidden = photos.slice(MAX_TILES);

  return (
    <div style={gridStyle}>
      {visible.map((photo, index) => {
        const shape = tileShape(photo, index, visible.length);
        return (
          <MediaFrame
            key={`${photo.id}-${index}`}
            media={photo}
            frameAspect={shape.aspect}
            overlay={mediaOverlay}
            onClick={onMediaClick}
            hidden={index === MAX_TILES - 1 ? hidden : undefined}
            style={{ gridColumn: `span ${shape.span}`, aspectRatio: shape.aspect }}
          >
            <img src={photo.src} alt={photo.alt ?? ''} style={FILL} />
          </MediaFrame>
        );
      })}
    </div>
  );
}

const gridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(6, 1fr)',
  gap: 2,
};
