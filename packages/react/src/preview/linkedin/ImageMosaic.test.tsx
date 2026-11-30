import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { overlayBoxes } from '../test-helpers';
import type { ReadyMedia } from '../types';
import { ImageMosaic } from './ImageMosaic';

const img = (n: number): ReadyMedia => ({
  id: `med_${n}`,
  kind: 'image',
  state: 'ready',
  src: `https://cdn.test/${n}.jpg`,
  alt: `image ${n}`,
});

const many = (count: number) =>
  Array.from({ length: count }, (_, i) => img(i + 1));

const sized = (count: number, width: number, height: number) =>
  many(count).map((item) => ({ ...item, width, height }));

/** 3:2 landscape photos, 2:3 portrait ones, and squares. */
const wide = (count: number) => sized(count, 1500, 1000);
const tall = (count: number) => sized(count, 1000, 1500);
const square = (count: number) => sized(count, 1080, 1080);

const pins = () => <span />;

function gridOf(container: HTMLElement): HTMLElement {
  const grid = container.firstElementChild;
  if (!(grid instanceof HTMLElement)) {
    throw new Error('the mosaic did not render a grid');
  }
  return grid;
}

function tilesOf(container: HTMLElement): HTMLElement[] {
  return Array.from(gridOf(container).children, (tile) => {
    if (!(tile instanceof HTMLElement)) {
      throw new Error('a tile that is not an element');
    }
    return tile;
  });
}

function box(left: number, top: number, width: number, height: number) {
  return { left, top, width, height };
}

describe('<ImageMosaic>', () => {
  it('renders a single image', () => {
    render(<ImageMosaic media={[img(1)]} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByAltText('image 1')).toBeDefined();
  });

  it('renders two images side by side', () => {
    render(<ImageMosaic media={many(2)} />);
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('renders all four for a 4-image post', () => {
    render(<ImageMosaic media={many(4)} />);
    expect(screen.getAllByRole('img')).toHaveLength(4);
  });

  it('caps at four tiles and shows a +N overlay for 5+', () => {
    render(<ImageMosaic media={many(6)} />);
    expect(screen.getAllByRole('img')).toHaveLength(4);
    expect(screen.getByText('+2')).toBeDefined();
  });

  describe('3+ photos: the first photo leads, as LinkedIn lays them out', () => {
    it.each([3, 4])('a landscape first photo spans the top, the rest share a row (%i)', (count) => {
      const { container } = render(<ImageMosaic media={wide(count)} />);
      const [top, ...below] = tilesOf(container);

      expect(top?.style.gridColumn).toBe('1 / -1');
      expect(below).toHaveLength(count - 1);
      expect(below.every((tile) => tile.style.gridColumn === '')).toBe(true);
      expect(gridOf(container).style.gridTemplateColumns).toBe(`repeat(${count - 1}, 1fr)`);
    });

    it.each([5, 6])('%i photos: one large on top, three below, the last showing +N', (count) => {
      const { container } = render(<ImageMosaic media={wide(count)} overlay={pins} />);
      const [top, ...below] = tilesOf(container);

      expect(top?.style.gridColumn).toBe('1 / -1');
      expect(below).toHaveLength(3);
      expect(gridOf(container).style.gridTemplateColumns).toBe('repeat(3, 1fr)');
      expect(below[2]?.textContent).toBe(`+${count - 4}`);
      expect(overlayBoxes()).toEqual([
        box(0, 0, 100, 100),
        box(-25, 0, 150, 100),
        box(-25, 0, 150, 100),
        box(-25, 0, 150, 100),
      ]);
    });

    it('the "+N" tile reports the first hidden photo', () => {
      const onClick = vi.fn();
      render(<ImageMosaic media={wide(6)} onClick={onClick} />);

      fireEvent.click(screen.getByRole('button', { name: '2 more photos' }));
      expect(onClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'med_5' }));
    });

    it('a size-less first photo goes on top, as in the feed', () => {
      const { container } = render(<ImageMosaic media={many(6)} />);
      expect(tilesOf(container)[0]?.style.gridColumn).toBe('1 / -1');
    });

    it.each([
      ['portrait', tall],
      ['square', square],
    ])('a %s first photo takes the left column, the rest stacked on the right', (_, photos) => {
      for (const count of [3, 4, 6]) {
        const { container, unmount } = render(<ImageMosaic media={photos(count)} />);
        const [left, ...right] = tilesOf(container);
        const stacked = Math.min(count, 4) - 1;

        expect(left?.style.gridRow).toBe('1 / -1');
        expect(right).toHaveLength(stacked);
        expect(gridOf(container).style.gridTemplateColumns).toBe('2fr 1fr');
        expect(gridOf(container).style.gridTemplateRows).toBe(`repeat(${stacked}, 1fr)`);
        unmount();
      }
    });
  });
});
