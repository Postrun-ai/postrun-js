import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MediaFrame } from './MediaFrame';
import type { ResolvedMedia } from './types';

const photo = (id: string, alt?: string): ResolvedMedia => ({
  id,
  kind: 'image',
  state: 'ready',
  src: `https://cdn.test/${id}.jpg`,
  alt,
});

const pinOverlay = () => (
  <button type="button" style={{ pointerEvents: 'auto' }}>
    Pin
  </button>
);

function renderFrame(props: Partial<Parameters<typeof MediaFrame>[0]> = {}) {
  const onClick = vi.fn<(media: ResolvedMedia) => void>();
  render(
    <MediaFrame media={photo('med_1', 'A cup of coffee')} frameAspect={1} onClick={onClick} {...props}>
      <img src="https://cdn.test/med_1.jpg" alt="A cup of coffee" />
    </MediaFrame>,
  );
  return onClick;
}

/** A button may not hold another interactive element, and no element may play
 * a button around its own interactive content. */
function nestedInteractive() {
  const insideButtons = document.querySelectorAll(
    'button :is(button, a, video, input, [tabindex]), [role="button"]',
  );
  return insideButtons.length;
}

describe('<MediaFrame>', () => {
  it('reports a click on the photo through a cover button named by its alt text', () => {
    const onClick = renderFrame();
    fireEvent.click(screen.getByRole('button', { name: 'A cup of coffee' }));
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'med_1' }));
  });

  it('keeps the frame a plain box: the button sits beside the photo and the overlay', () => {
    renderFrame({ overlay: pinOverlay });
    const cover = screen.getByRole('button', { name: 'A cup of coffee' });
    expect(cover.childElementCount).toBe(0);
    expect(nestedInteractive()).toBe(0);
  });

  it('leaves a click on an interactive overlay element to the overlay', () => {
    const onClick = renderFrame({ overlay: pinOverlay });
    fireEvent.click(screen.getByRole('button', { name: 'Pin' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('draws the keyboard focus ring inside the clipped frame', () => {
    renderFrame();
    const cover = screen.getByRole('button', { name: 'A cup of coffee' });
    expect(cover.style.outlineOffset).toBe('-3px');
  });

  it('adds no button when the host does not listen for clicks', () => {
    renderFrame({ onClick: undefined });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('stands for the hidden photos as "+N", reporting the first of them', () => {
    const onClick = renderFrame({
      hidden: [photo('med_5'), photo('med_6'), photo('med_7')],
    });
    expect(screen.getByText('+3')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '3 more photos' }));
    expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'med_5' }));
  });
});
