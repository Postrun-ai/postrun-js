import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import type { ResolvedMedia } from './types';

/** Drawn over one photo or video in any layout: carousel slide, mosaic tile,
 * grid cell, document page or video cover. Receives the media it sits on. */
export type MediaOverlay = (media: ResolvedMedia) => ReactNode;

/** A click on one media item, including the "+N" tile that hides the rest
 * (it reports the first hidden item). */
export type MediaClick = (media: ResolvedMedia) => void;

/** A box in percentages of its frame. */
export interface FrameBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const WHOLE_FRAME: FrameBox = { left: 0, top: 0, width: 100, height: 100 };

/**
 * Where the WHOLE photo sits when a frame of `frameAspect` (width / height)
 * crops it with `object-fit: cover`. The parts outside the frame are hidden,
 * so a spot stored as a fraction of the photo lands on the same pixel in every
 * layout, whatever each network crops.
 */
export function coverBox(
  media: Pick<ResolvedMedia, 'width' | 'height'>,
  frameAspect: number,
): FrameBox {
  if (!media.width || !media.height) {
    return WHOLE_FRAME;
  }

  const mediaAspect = media.width / media.height;

  if (mediaAspect > frameAspect) {
    const width = (mediaAspect / frameAspect) * 100;
    return { left: (100 - width) / 2, top: 0, width, height: 100 };
  }

  const height = (frameAspect / mediaAspect) * 100;
  return { left: 0, top: (100 - height) / 2, width: 100, height };
}

/** The host's overlay, placed over the whole photo inside a cropping frame.
 * The frame must be `position: relative` with `overflow: hidden`. Clicks pass
 * through to the media (a video's controls) except on overlay elements that set
 * `pointer-events: auto`. The box follows the frame's measured shape;
 * `frameAspect` is the shape until the frame is measured (the first paint). */
export function MediaOverlayBox(props: {
  media: ResolvedMedia;
  frameAspect: number;
  overlay?: MediaOverlay;
}) {
  const content = props.overlay?.(props.media);
  const shown = content !== null && content !== undefined && content !== false;
  const [boxRef, measuredAspect] = useFrameAspect(shown);

  if (!shown) {
    return null;
  }

  const box = coverBox(props.media, measuredAspect ?? props.frameAspect);

  return (
    <div
      ref={boxRef}
      data-pr-media-overlay=""
      style={{
        position: 'absolute',
        left: `${box.left}%`,
        top: `${box.top}%`,
        width: `${box.width}%`,
        height: `${box.height}%`,
        pointerEvents: 'none',
      }}
    >
      {content}
    </div>
  );
}

/** The width / height of the box's frame (its parent), kept current as the
 * frame resizes. Undefined until the frame has a size. */
function useFrameAspect(observe: boolean) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<number>();

  useLayoutEffect(() => {
    const frame = boxRef.current?.parentElement;
    if (!observe || !frame || typeof ResizeObserver === 'undefined') {
      return;
    }
    const measure = () => {
      const { width, height } = frame.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setAspect(width / height);
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [observe]);

  return [boxRef, aspect] as const;
}
