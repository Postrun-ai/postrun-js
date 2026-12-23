import type { InstagramPostVariant, PostVariant } from '@postrun/js';
import { fireEvent, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  cardOf,
  hostOf,
  connection,
  inPreview,
  overlayBoxes,
  photoSized,
  previewBody,
  processingMedia,
  readyMedia,
  readyVideo,
} from '../test-helpers';
import { InstagramPostPreview } from './InstagramPostPreview';

// Embla reads matchMedia + IntersectionObserver + ResizeObserver (absent in jsdom).
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (q: string) => ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    configurable: true,
    value: Observer,
  });
  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    configurable: true,
    value: Observer,
  });
});

afterAll(() => {
  // @ts-expect-error — remove the test-only stubs.
  delete window.matchMedia;
  // @ts-expect-error — remove the test-only stubs.
  delete window.IntersectionObserver;
  // @ts-expect-error — remove the test-only stubs.
  delete window.ResizeObserver;
});

const conn = connection({ platform: 'instagram' });
const image = [readyMedia('m1', 'instagram', { alt_text: 'a cat' })];

function igVariant(
  overrides: Partial<InstagramPostVariant> = {},
): InstagramPostVariant {
  return {
    platform: 'instagram',
    connection_id: 'conn_1',
    body: '',
    media: [{ media_id: 'm1' }],
    settings: {},
    ...overrides,
  };
}

describe('<InstagramPostPreview>', () => {
  it('derives the username/avatar from the connection and renders image + caption', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({ body: 'spring shoot' })}
        connection={conn}
        media={image}
        verified
      />,
    );
    expect(inPreview().getAllByText('acmestudio').length).toBeGreaterThan(0);
    expect(inPreview().getByLabelText('Verified')).toBeDefined();
    expect(inPreview().getByAltText('a cat')).toBeDefined();
    expect(inPreview().getByText(/spring shoot/)).toBeDefined();
  });

  it('renders the like/comment/share/save actions (no fabricated counts)', () => {
    render(
      <InstagramPostPreview variant={igVariant()} connection={conn} media={image} />,
    );
    expect(inPreview().getByLabelText('Like')).toBeDefined();
    expect(inPreview().getByLabelText('Comment')).toBeDefined();
    expect(inPreview().getByLabelText('Share')).toBeDefined();
    expect(inPreview().getByLabelText('Save')).toBeDefined();
    expect(previewBody().textContent).not.toMatch(/\d+ likes/i);
  });

  it('shows collaborators in the header when present', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({
          settings: { collaborators: ['janedev'] },
        })}
        connection={conn}
        media={image}
      />,
    );
    expect(inPreview().getByText(/janedev/)).toBeDefined();
  });

  it('renders a carousel for multiple images', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({
          media: [{ media_id: 'm1' }, { media_id: 'm2' }],
        })}
        connection={conn}
        media={[readyMedia('m1', 'instagram'), readyMedia('m2', 'instagram')]}
      />,
    );
    expect(previewBody().querySelectorAll('img').length).toBeGreaterThan(1);
  });

  it('renders a FEED card (not a reel) for a single image — shape derived from the media', () => {
    render(
      <InstagramPostPreview
        variant={igVariant()}
        connection={conn}
        media={image}
      />,
    );
    expect(previewBody().querySelector('video')).toBeNull();
    expect(previewBody().querySelector('img')).not.toBeNull();
  });

  it('renders a reel (vertical video + audio label)', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({
          body: 'behind the scenes',
          media: [{ media_id: 'v1' }],
          settings: { audio_name: 'Original audio' },
        })}
        connection={conn}
        media={[readyVideo('v1', 'instagram')]}
      />,
    );
    expect(previewBody().querySelector('video')).not.toBeNull();
    expect(inPreview().getByText(/Original audio/)).toBeDefined();
  });

  it('accepts a FETCHED (read-shape) variant with enriched media inline', () => {
    const fetched: Extract<PostVariant, { platform: 'instagram' }> = {
      platform: 'instagram',
      post_type: 'single_image',
      media_type: 'IMAGE',
      id: 'pv_ig1',
      object: 'post_variant',
      connection_id: 'conn_1',
      body: 'fetched instagram post',
      status: 'draft',
      result: null,
      error: null,
      warnings: [],
      supported_actions: [],
      platform_status: null,
      media: [
        {
          media_id: 'm1',
          position: 0,
          alt_text_override: null,
          media: readyMedia('m1', 'instagram'),
        },
      ],
      settings: {},
    };
    // No `media` prop — the read variant carries its asset inline.
    render(
      <InstagramPostPreview variant={fetched} connection={conn} />,
    );
    expect(inPreview().getByText(/fetched instagram post/)).toBeDefined();
    // The inline asset's instagram rendition renders (no "processing" tile).
    expect(
      previewBody().querySelector('img[src="https://cdn.test/m1.jpg"]'),
    ).not.toBeNull();
  });

  it('shows a media placeholder (not a black void) when a feed post has no media', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({ media: [] })}
        connection={conn}
        media={[]}
      />,
    );
    expect(inPreview().getByText('No media yet')).toBeDefined();
  });

  it('shows a processing skeleton when the asset is still processing', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({ media: [{ media_id: 'm1' }] })}
        connection={conn}
        media={[processingMedia('m1')]}
      />,
    );
    expect(inPreview().getByText('Processing media…')).toBeDefined();
  });

  it('pins the card to a stable width so empty and populated cards match (zero shift)', () => {
    const { container } = render(
      <InstagramPostPreview
        variant={igVariant({ media: [] })}
        connection={conn}
        media={[]}
      />,
    );
    const host = hostOf(container);
    expect(host.style.width).toBe('100%');
    expect(host.style.maxWidth).toBe('470px');
  });


  describe('media overlay and click', () => {
    const overlay = (item: { id: string }) => <span data-testid="overlay">{item.id}</span>;
    const overlaid = () => inPreview().getAllByTestId('overlay').map((el) => el.textContent);

    function renderPost(ids: string[], media: Parameters<typeof InstagramPostPreview>[0]['media']) {
      const onMediaClick = vi.fn();
      render(
        <InstagramPostPreview
          variant={igVariant({ body: 'spring shoot', media: ids.map((media_id) => ({ media_id })) })}
          connection={conn}
          media={media}
          mediaOverlay={overlay}
          onMediaClick={onMediaClick}
        />,
      );
      return onMediaClick;
    }

    it('draws the overlay over a single photo and reports its click', () => {
      const onMediaClick = renderPost(['m1'], image);
      expect(overlaid()).toEqual(['m1']);
      fireEvent.click(inPreview().getByRole('button', { name: 'a cat' }));
      expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    });

    it('draws the overlay on every carousel slide and reports the clicked one', () => {
      const ids = ['m1', 'm2', 'm3'];
      const onMediaClick = renderPost(ids, ids.map((id) => readyMedia(id, 'instagram')));
      expect(overlaid()).toEqual(ids);
      fireEvent.click(inPreview().getAllByRole('button', { name: 'Photo' })[2]!);
      expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'm3' }));
    });

    it('draws the overlay over a reel; a click on its caption is not a media click', () => {
      const onMediaClick = renderPost(['v1'], [readyVideo('v1', 'instagram')]);
      expect(overlaid()).toEqual(['v1']);

      fireEvent.click(inPreview().getByText(/spring shoot/));
      expect(onMediaClick).not.toHaveBeenCalled();

      fireEvent.click(inPreview().getByRole('button', { name: 'Video' }));
      expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }));
    });
  });

  describe('theme', () => {
    it('follows the host’s color-scheme with theme="inherit"', () => {
      const { container } = render(
        <InstagramPostPreview variant={igVariant()} connection={conn} media={image} theme="inherit" />,
      );
      const card = cardOf(container);
      expect(card.style.colorScheme).toBe('');
      expect(hostOf(container).style.getPropertyValue('--pr-ig-bg')).toContain('light-dark');
    });

    it('keeps a reel dark whatever the host’s scheme', () => {
      const { container } = render(
        <InstagramPostPreview
          variant={igVariant({ media: [{ media_id: 'v1' }] })}
          connection={conn}
          media={[readyVideo('v1', 'instagram')]}
          theme="inherit"
        />,
      );
      expect(cardOf(container).style.colorScheme).toBe('dark');
    });
  });

  it('highlights the caption from tokenizeCaption: no trailing dot on a tag', () => {
    render(
      <InstagramPostPreview
        variant={igVariant({ body: 'Fresh #oatlatte. Shot with @acme.studio.' })}
        connection={conn}
        media={image}
      />,
    );
    expect(inPreview().getByText('#oatlatte')).toBeDefined();
    expect(inPreview().getByText('@acme.studio')).toBeDefined();
  });

  it('leaves a click on a feed video to its own controls', () => {
    const onMediaClick = vi.fn();
    render(
      <InstagramPostPreview
        variant={igVariant({ media: [{ media_id: 'm1' }, { media_id: 'v1' }] })}
        connection={conn}
        media={[...image, readyVideo('v1', 'instagram')]}
        onMediaClick={onMediaClick}
      />,
    );
    const video = previewBody().querySelector('video');
    if (!video) {
      throw new Error('no video');
    }
    fireEvent.click(video);
    expect(onMediaClick).not.toHaveBeenCalled();
    expect(previewBody().querySelector('[role="button"]')).toBeNull();
  });

  describe('crops as it will publish (Q6)', () => {
    const SIZES = {
      '2:3': { width: 1000, height: 1500 },
      '1:1': { width: 1080, height: 1080 },
      '16:9': { width: 1600, height: 900 },
    };

    function renderPhotos(shapes: (keyof typeof SIZES)[]) {
      const media = shapes.map((shape, i) => photoSized(`m${i + 1}`, 'instagram', SIZES[shape]));
      render(
        <InstagramPostPreview
          variant={igVariant({ media: media.map((m) => ({ media_id: m.id })) })}
          connection={conn}
          media={media}
          mediaOverlay={() => <span />}
        />,
      );
    }

    function frameAspects() {
      return Array.from(previewBody().querySelectorAll('[data-pr-media-overlay]'), (box) => {
        const frame = box.parentElement?.closest('[style*="aspect-ratio"]');
        if (!(frame instanceof HTMLElement)) {
          throw new Error('an overlay outside a sized frame');
        }
        return Number(frame.style.aspectRatio);
      });
    }

    it.each([
      ['2:3', 0.8],
      ['1:1', 1],
      ['16:9', 16 / 9],
    ] as const)('takes a %s first photo’s shape, kept between 4:5 and 1.91:1', (shape, aspect) => {
      renderPhotos([shape]);
      expect(frameAspects()[0]).toBeCloseTo(aspect, 4);
    });

    it('gives every carousel slide the first photo’s frame', () => {
      renderPhotos(['2:3', '16:9', '1:1']);
      expect(frameAspects()).toEqual([0.8, 0.8, 0.8]);
      const [tall, wide, square] = overlayBoxes();
      expect(tall?.top).toBeCloseTo(-10, 4);
      expect(tall?.height).toBeCloseTo(120, 4);
      expect(wide?.left).toBeCloseTo(-61.111, 2);
      expect(wide?.width).toBeCloseTo(222.222, 2);
      expect(square?.left).toBeCloseTo(-12.5, 4);
      expect(square?.width).toBeCloseTo(125, 4);
    });
  });
});
