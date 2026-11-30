import { act, render, screen } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { feedAspect } from './MediaFrame';
import { type FrameBox, MediaOverlayBox, coverBox } from './media-overlay';
import type { ResolvedMedia } from './types';

const photo = (width?: number, height?: number): ResolvedMedia => ({
  id: 'med_1',
  kind: 'image',
  state: 'ready',
  src: 'https://cdn/a.jpg',
  width,
  height,
});

describe('coverBox', () => {
  it('fills the frame when the photo has the frame’s shape', () => {
    expect(coverBox(photo(1080, 1080), 1)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
  });

  it('overflows top and bottom when a tall photo is cropped into a square', () => {
    // 2:3 in 1:1 → the photo is 150% of the frame's height, centred.
    expect(coverBox(photo(720, 1080), 1)).toEqual({ left: 0, top: -25, width: 100, height: 150 });
  });

  it('overflows left and right when a wide photo is cropped into a 4:5 frame', () => {
    // 16:9 in 4:5 → width = (16/9) / (4/5) = 222.2…%.
    const box = coverBox(photo(1600, 900), 4 / 5);
    expect(box.top).toBe(0);
    expect(box.height).toBe(100);
    expect(box.width).toBeCloseTo(222.22, 2);
    expect(box.left).toBeCloseTo(-61.11, 2);
  });

  it('fills the frame when the photo’s size is unknown', () => {
    expect(coverBox(photo(), 1)).toEqual({ left: 0, top: 0, width: 100, height: 100 });
  });
});

describe('MediaOverlayBox', () => {
  it('renders the overlay for that media, over the whole photo', () => {
    render(
      <MediaOverlayBox
        media={photo(720, 1080)}
        frameAspect={1}
        overlay={(media) => <span>pins for {media.id}</span>}
      />,
    );

    const box = screen.getByText('pins for med_1').parentElement;
    expect(box?.style).toMatchObject({
      position: 'absolute',
      left: '0%',
      top: '-25%',
      width: '100%',
      height: '150%',
    });
  });

  it('lets clicks through to the media (video controls) unless the overlay opts in', () => {
    render(
      <MediaOverlayBox media={photo(1, 1)} frameAspect={1} overlay={() => <span>pin</span>} />,
    );

    expect(screen.getByText('pin').parentElement?.style.pointerEvents).toBe('none');
  });

  it('renders nothing when the overlay has nothing for this media', () => {
    const { container } = render(
      <MediaOverlayBox media={photo(1, 1)} frameAspect={1} overlay={() => null} />,
    );
    expect(container.innerHTML).toBe('');
  });

  describe('measuring its frame', () => {
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    function frameRect(width: number, height: number): DOMRect {
      return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON: () => ({}) };
    }

    it('follows the frame’s measured shape, not the one it was told', () => {
      const resized: (() => void)[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: () => void) {
            resized.push(callback);
          }
          observe() {}
          disconnect() {}
        },
      );
      const { container } = render(
        <div>
          <MediaOverlayBox media={photo(1000, 1500)} frameAspect={1} overlay={() => <span>pin</span>} />
        </div>,
      );
      const box = screen.getByText('pin').parentElement;
      expect(box?.style.top).toBe('-25%');

      const frame = container.firstElementChild;
      if (!(frame instanceof HTMLElement)) {
        throw new Error('no frame');
      }
      vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(frameRect(400, 450));
      act(() => resized.forEach((callback) => callback()));

      expect(parseFloat(box?.style.top ?? '')).toBeCloseTo(-16.667, 2);
      expect(parseFloat(box?.style.height ?? '')).toBeCloseTo(133.333, 2);
    });

    it('keeps the given shape while the frame has no size yet', () => {
      const resized: (() => void)[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: () => void) {
            resized.push(callback);
          }
          observe() {}
          disconnect() {}
        },
      );
      render(
        <div>
          <MediaOverlayBox media={photo(1000, 1500)} frameAspect={1} overlay={() => <span>pin</span>} />
        </div>,
      );
      act(() => resized.forEach((callback) => callback()));
      expect(screen.getByText('pin').parentElement?.style.top).toBe('-25%');
    });
  });

  it('renders nothing without an overlay', () => {
    const { container } = render(<MediaOverlayBox media={photo(1, 1)} frameAspect={1} />);
    expect(container.innerHTML).toBe('');
  });
});

type Box = readonly [left: number, top: number, width: number, height: number];

const PHOTOS = {
  '2:3': [1000, 1500],
  '4:5': [1080, 1350],
  '1:1': [1080, 1080],
  '16:9': [1600, 900],
  '1.91:1': [1910, 1000],
  '9:16': [900, 1600],
} as const;

/** Every frame shape a card lays media out in. */
const FRAMES = {
  '1:1': 1,
  '4:5': 4 / 5,
  '1.91:1': 1.91,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '8:9': 8 / 9,
  'mosaic half tile': 552 / 272 / 2,
  'mosaic tile': 552 / 272,
} as const;

/** The box each photo gets in each frame, worked out by hand from the frame and
 * photo shapes (photo wider than frame: it overflows left and right). */
const EXPECTED: Record<keyof typeof PHOTOS, Record<keyof typeof FRAMES, Box>> = {
  '2:3': {
    '1:1': [0, -25, 100, 150],
    '4:5': [0, -10, 100, 120],
    '1.91:1': [0, -93.25, 100, 286.5],
    '16:9': [0, -83.333, 100, 266.667],
    '9:16': [-9.259, 0, 118.519, 100],
    '8:9': [0, -16.667, 100, 133.333],
    'mosaic half tile': [0, -26.103, 100, 152.206],
    'mosaic tile': [0, -102.206, 100, 304.412],
  },
  '4:5': {
    '1:1': [0, -12.5, 100, 125],
    '4:5': [0, 0, 100, 100],
    '1.91:1': [0, -69.375, 100, 238.75],
    '16:9': [0, -61.111, 100, 222.222],
    '9:16': [-21.111, 0, 142.222, 100],
    '8:9': [0, -5.556, 100, 111.111],
    'mosaic half tile': [0, -13.419, 100, 126.838],
    'mosaic tile': [0, -76.838, 100, 253.676],
  },
  '1:1': {
    '1:1': [0, 0, 100, 100],
    '4:5': [-12.5, 0, 125, 100],
    '1.91:1': [0, -45.5, 100, 191],
    '16:9': [0, -38.889, 100, 177.778],
    '9:16': [-38.889, 0, 177.778, 100],
    '8:9': [-6.25, 0, 112.5, 100],
    'mosaic half tile': [0, -0.735, 100, 101.471],
    'mosaic tile': [0, -51.471, 100, 202.941],
  },
  '16:9': {
    '1:1': [-38.889, 0, 177.778, 100],
    '4:5': [-61.111, 0, 222.222, 100],
    '1.91:1': [0, -3.719, 100, 107.438],
    '16:9': [0, 0, 100, 100],
    '9:16': [-108.025, 0, 316.049, 100],
    '8:9': [-50, 0, 200, 100],
    'mosaic half tile': [-37.601, 0, 175.201, 100],
    'mosaic tile': [0, -7.077, 100, 114.154],
  },
  '1.91:1': {
    '1:1': [-45.5, 0, 191, 100],
    '4:5': [-69.375, 0, 238.75, 100],
    '1.91:1': [0, 0, 100, 100],
    '16:9': [-3.719, 0, 107.438, 100],
    '9:16': [-119.778, 0, 339.556, 100],
    '8:9': [-57.438, 0, 214.875, 100],
    'mosaic half tile': [-44.116, 0, 188.232, 100],
    'mosaic tile': [0, -3.126, 100, 106.252],
  },
  '9:16': {
    '1:1': [0, -38.889, 100, 177.778],
    '4:5': [0, -21.111, 100, 142.222],
    '1.91:1': [0, -119.778, 100, 339.556],
    '16:9': [0, -108.025, 100, 316.049],
    '9:16': [0, 0, 100, 100],
    '8:9': [0, -29.012, 100, 158.025],
    'mosaic half tile': [0, -40.196, 100, 180.392],
    'mosaic tile': [0, -130.392, 100, 360.784],
  },
};

function expectBox(actual: FrameBox, [left, top, width, height]: Box) {
  expect(actual.left).toBeCloseTo(left, 2);
  expect(actual.top).toBeCloseTo(top, 2);
  expect(actual.width).toBeCloseTo(width, 2);
  expect(actual.height).toBeCloseTo(height, 2);
}

const photoNames = Object.keys(PHOTOS) as (keyof typeof PHOTOS)[];
const frameNames = Object.keys(FRAMES) as (keyof typeof FRAMES)[];

describe('coverBox in every frame a card uses', () => {
  it.each(photoNames.flatMap((p) => frameNames.map((f) => [p, f] as const)))(
    'places a %s photo in a %s frame',
    (photoName, frameName) => {
      const [width, height] = PHOTOS[photoName];
      expectBox(coverBox(photo(width, height), FRAMES[frameName]), EXPECTED[photoName][frameName]);
    },
  );

  it.each(frameNames)('fills a %s frame when the photo’s size is unknown', (frameName) => {
    expectBox(coverBox(photo(), FRAMES[frameName]), [0, 0, 100, 100]);
  });

  it.each([
    ['2:3', 4 / 5, [0, -10, 100, 120]],
    ['4:5', 4 / 5, [0, 0, 100, 100]],
    ['1:1', 1, [0, 0, 100, 100]],
    ['16:9', 16 / 9, [0, 0, 100, 100]],
    ['1.91:1', 1.91, [0, 0, 100, 100]],
    ['9:16', 4 / 5, [0, -21.111, 100, 142.222]],
  ] as const)('places a %s photo in the Instagram feed frame it publishes in', (name, frame, box) => {
    const [width, height] = PHOTOS[name];
    expect(feedAspect(photo(width, height))).toBeCloseTo(frame, 6);
    expectBox(coverBox(photo(width, height), feedAspect(photo(width, height))), box);
  });
});

/** Where a spot on the photo (fractions 0–1) lands in a frame, in percent of
 * the frame: what CSS does to a pin at `left: x%` inside the overlay box. */
function toFrame(box: FrameBox, [x, y]: [number, number]): [number, number] {
  return [box.left + x * box.width, box.top + y * box.height];
}

function toPhoto(box: FrameBox, [fx, fy]: [number, number]): [number, number] {
  return [(fx - box.left) / box.width, (fy - box.top) / box.height];
}

/** The part of the photo (fractions 0–1, along one axis) both frames show. */
function shownByBoth(a: FrameBox, b: FrameBox, axis: 'x' | 'y'): [number, number] {
  const shown = (box: FrameBox): [number, number] => {
    const [start, size] = axis === 'x' ? [box.left, box.width] : [box.top, box.height];
    return [-start / size, (100 - start) / size];
  };
  const [[loA, hiA], [loB, hiB]] = [shown(a), shown(b)];
  return [Math.max(loA, loB), Math.min(hiA, hiB)];
}

const side = fc.integer({ min: 1, max: 10_000 });
const frameAspect = fc.double({ min: 0.05, max: 20, noNaN: true, noDefaultInfinity: true });
const spot = fc.tuple(
  fc.double({ min: 0, max: 1, noNaN: true }),
  fc.double({ min: 0, max: 1, noNaN: true }),
);
const EPSILON = 1e-6;

describe('coverBox for any photo and frame', () => {
  it('covers the whole frame', () => {
    fc.assert(
      fc.property(side, side, frameAspect, (width, height, frame) => {
        const box = coverBox(photo(width, height), frame);
        expect(box.left).toBeLessThanOrEqual(EPSILON);
        expect(box.top).toBeLessThanOrEqual(EPSILON);
        expect(box.left + box.width).toBeGreaterThanOrEqual(100 - EPSILON);
        expect(box.top + box.height).toBeGreaterThanOrEqual(100 - EPSILON);
      }),
    );
  });

  it('keeps the photo’s shape', () => {
    fc.assert(
      fc.property(side, side, frameAspect, (width, height, frame) => {
        const box = coverBox(photo(width, height), frame);
        const boxAspect = (box.width / box.height) * frame;
        expect(Math.abs(boxAspect / (width / height) - 1)).toBeLessThan(EPSILON);
      }),
    );
  });

  it('is centred on the frame', () => {
    fc.assert(
      fc.property(side, side, frameAspect, (width, height, frame) => {
        const box = coverBox(photo(width, height), frame);
        expect(box.left + box.width / 2).toBeCloseTo(50, 6);
        expect(box.top + box.height / 2).toBeCloseTo(50, 6);
      }),
    );
  });

  it('brings a spot back to the same place on the photo after a frame', () => {
    fc.assert(
      fc.property(side, side, frameAspect, spot, (width, height, frame, point) => {
        const box = coverBox(photo(width, height), frame);
        const [x, y] = toPhoto(box, toFrame(box, point));
        expect(x).toBeCloseTo(point[0], 9);
        expect(y).toBeCloseTo(point[1], 9);
      }),
    );
  });

  it('points at the same photo spot from two frames where both show it', () => {
    fc.assert(
      fc.property(side, side, frameAspect, frameAspect, spot, (width, height, a, b, [u, v]) => {
        const media = photo(width, height);
        const [boxA, boxB] = [coverBox(media, a), coverBox(media, b)];
        const [xs, ys] = [shownByBoth(boxA, boxB, 'x'), shownByBoth(boxA, boxB, 'y')];
        const point: [number, number] = [xs[0] + u * (xs[1] - xs[0]), ys[0] + v * (ys[1] - ys[0])];

        const [inA, inB] = [toFrame(boxA, point), toFrame(boxB, point)];
        for (const value of [...inA, ...inB]) {
          expect(value).toBeGreaterThanOrEqual(-EPSILON);
          expect(value).toBeLessThanOrEqual(100 + EPSILON);
        }
        const [fromA, fromB] = [toPhoto(boxA, inA), toPhoto(boxB, inB)];
        expect(fromA[0]).toBeCloseTo(fromB[0], 9);
        expect(fromA[1]).toBeCloseTo(fromB[1], 9);
      }),
    );
  });
});

