import type { MediaResource } from '@postrun/js';
import { fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MediaOverlay } from '../media-overlay';
import {
  cardOf,
  connection,
  fakeTextLayout,
  inPreview,
  mediaAsset,
  previewBody,
  processingMedia,
  readyMedia,
  readyVideo,
} from '../test-helpers';
import type { ResolvedMedia } from '../types';
import {
  FacebookPostPreview,
  type FacebookPostPreviewProps,
  type FacebookPreviewVariant,
  FacebookPreviewRoot,
  useFacebookPreview,
} from './FacebookPostPreview';

const conn = connection({
  platform: 'facebook_page',
  external_account_name: 'Ember Coffee',
  username: 'embercoffee',
});

function fbVariant(over: Partial<FacebookPreviewVariant> = {}): FacebookPreviewVariant {
  return { platform: 'facebook_page', ...over };
}

function photos(count: number): MediaResource[] {
  return Array.from({ length: count }, (_, i) => readyMedia(`med_${i + 1}`, 'facebook_page'));
}

function landscapeVideo(id: string): MediaResource {
  return mediaAsset(id, {
    kind: 'video',
    per_platform: {
      facebook_page: {
        status: 'ready',
        url: `https://cdn.test/${id}.mp4`,
        width: 1920,
        height: 1080,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
  });
}

function renderPost(
  media: MediaResource[],
  props: Partial<FacebookPostPreviewProps> = {},
  settings?: FacebookPreviewVariant['settings'],
) {
  return render(
    <FacebookPostPreview
      variant={fbVariant({ media: media.map((m) => ({ media_id: m.id })), settings })}
      connection={conn}
      media={media}
      {...props}
    />,
  );
}

const pins: MediaOverlay = (media) => <span data-testid="pin">{media.id}</span>;

function mediaFrames() {
  return Array.from(previewBody().querySelectorAll('img[src^="https://cdn.test/med_"]'), (img) => {
    if (!(img.parentElement instanceof HTMLElement)) {
      throw new Error('a photo outside its frame');
    }
    return img.parentElement;
  });
}

function tileShapes() {
  return mediaFrames().map((tile) => `${tile.style.gridColumn} ${tile.style.aspectRatio}`);
}

function photoSized(width: number, height: number): MediaResource {
  return mediaAsset('med_1', {
    per_platform: {
      facebook_page: {
        status: 'ready',
        url: 'https://cdn.test/med_1.jpg',
        width,
        height,
        bytes: 1,
        warnings: [],
        errors: [],
      },
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<FacebookPostPreview> photos', () => {
  it.each([
    [2, ['span 3 1', 'span 3 1']],
    [3, ['span 6 1.5', 'span 3 1', 'span 3 1']],
    [4, ['span 6 1.5', 'span 2 1', 'span 2 1', 'span 2 1']],
    [5, ['span 3 1', 'span 3 1', 'span 2 1', 'span 2 1', 'span 2 1']],
    [6, ['span 3 1', 'span 3 1', 'span 2 1', 'span 2 1', 'span 2 1']],
  ])('lays out %i photos as Facebook does', (count, shapes) => {
    renderPost(photos(count));
    expect(tileShapes()).toEqual(shapes);
  });

  it.each([
    ['a tall photo at 4:5', 1080, 1920, '0.8'],
    ['a wide photo at 1.91:1', 3000, 1000, '1.91'],
    ['a square photo as it is', 1080, 1080, '1'],
  ])('shows one photo full width, %s', (_, width, height, aspect) => {
    renderPost([photoSized(width, height)]);
    expect(tileShapes()).toEqual([`span 6 ${aspect}`]);
  });

  it.each([
    [5, null],
    [6, '+1'],
    [8, '+3'],
  ])('dims the fifth of %i photos with the hidden count', (count, label) => {
    renderPost(photos(count));
    expect(inPreview().queryByText(/^\+\d+$/)?.textContent ?? null).toBe(label);
  });

  it('reports the clicked photo, and the first hidden photo for "+N"', () => {
    const onMediaClick = vi.fn<(media: ResolvedMedia) => void>();
    renderPost(photos(8), { onMediaClick });

    fireEvent.click(inPreview().getAllByRole('button', { name: 'Photo' })[1]!);
    fireEvent.click(inPreview().getByRole('button', { name: '3 more photos' }));

    expect(onMediaClick.mock.calls.map(([media]) => media.id)).toEqual(['med_2', 'med_6']);
  });

  it('reports a click on a photo under the overlay', () => {
    const onMediaClick = vi.fn<(media: ResolvedMedia) => void>();
    renderPost(photos(2), { onMediaClick, mediaOverlay: pins });

    fireEvent.click(inPreview().getAllByRole('button', { name: 'Photo' })[1]!);

    expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'med_2' }));
  });

  it('draws the overlay once on every visible photo, hidden ones excluded', () => {
    renderPost(photos(8), { mediaOverlay: pins });
    expect(inPreview().getAllByTestId('pin').map((pin) => pin.textContent)).toEqual([
      'med_1',
      'med_2',
      'med_3',
      'med_4',
      'med_5',
    ]);
  });

  it('makes nothing clickable without onMediaClick', () => {
    renderPost(photos(6));
    expect(inPreview().queryAllByRole('button', { name: /photo/ })).toHaveLength(0);
  });

  it('holds the media slot while the photos process', () => {
    renderPost([processingMedia('med_1')]);
    expect(inPreview().getByText('Processing media…')).toBeDefined();
  });
});

describe('<FacebookPostPreview> video', () => {
  it('shows a landscape video as a cover with a play button and its length', () => {
    renderPost([landscapeVideo('vid_1')], { mediaOverlay: pins });

    const video = previewBody().querySelector('video');
    if (!video) {
      throw new Error('no video element');
    }
    expect(video.getAttribute('src')).toBe('https://cdn.test/vid_1.mp4');
    Object.defineProperty(video, 'duration', { value: 84.6 });
    fireEvent.loadedMetadata(video);

    expect(inPreview().getByText('1:24')).toBeDefined();
    expect(inPreview().getByTestId('pin').textContent).toBe('vid_1');
    expect(inPreview().queryByText('Reels')).toBeNull();
  });

  it('reports a click on the video cover', () => {
    const onMediaClick = vi.fn<(media: ResolvedMedia) => void>();
    renderPost([landscapeVideo('vid_1')], { onMediaClick });

    fireEvent.click(inPreview().getByRole('button', { name: 'Video' }));

    expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'vid_1' }));
  });

  it('shows a Reel as a dark Reel with the overlay and click', () => {
    const onMediaClick = vi.fn<(media: ResolvedMedia) => void>();
    renderPost(
      [readyVideo('vid_1', 'facebook_page')],
      { onMediaClick, mediaOverlay: pins, theme: 'light' },
      { video_format: 'reel' },
    );

    expect(inPreview().getByText('Reels')).toBeDefined();
    expect(inPreview().getByTestId('pin').textContent).toBe('vid_1');
    fireEvent.click(inPreview().getByRole('button', { name: 'Video' }));
    expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'vid_1' }));
  });
  it('shows a landscape video as a Reel when video_format is reel', () => {
    renderPost([landscapeVideo('vid_1')], {}, { video_format: 'reel' });
    expect(inPreview().getByText('Reels')).toBeDefined();
  });

  it('shows a vertical video as a feed video when video_format is video', () => {
    renderPost([readyVideo('vid_1', 'facebook_page')], {}, { video_format: 'video' });
    expect(inPreview().queryByText('Reels')).toBeNull();
    expect(previewBody().querySelector('video')?.getAttribute('src')).toBe('https://cdn.test/vid_1.mp4');
  });
});

describe('<FacebookPostPreview> link card', () => {
  const linkPreview = {
    title: 'Winter menu: oat lattes and pour-over',
    description: 'Slow coffee, roasted in town.',
  };

  it('shows the domain, title and description for a link post', () => {
    render(
      <FacebookPostPreview
        variant={fbVariant({ settings: { link: 'https://www.embercoffee.com/menu' } })}
        connection={conn}
        linkPreview={linkPreview}
      />,
    );
    expect(inPreview().getByText('embercoffee.com')).toBeDefined();
    expect(inPreview().getByText(linkPreview.title)).toBeDefined();
    expect(inPreview().getByText(linkPreview.description)).toBeDefined();
  });

  it('shows the photos and no link card when the post has both (Q8)', () => {
    const media = photos(2);
    render(
      <FacebookPostPreview
        variant={fbVariant({
          settings: { link: 'https://embercoffee.com/menu' },
          media: media.map((m) => ({ media_id: m.id })),
        })}
        connection={conn}
        media={media}
        linkPreview={linkPreview}
      />,
    );
    expect(mediaFrames()).toHaveLength(2);
    expect(inPreview().queryByText(linkPreview.title)).toBeNull();
  });

  it('gives custom parts no link when the post has media (Q8)', () => {
    function LinkProbe() {
      return <span>{useFacebookPreview().link ? 'link' : 'no link'}</span>;
    }
    const media = [processingMedia('med_1')];
    render(
      <FacebookPreviewRoot
        variant={fbVariant({
          settings: { link: 'https://embercoffee.com/menu' },
          media: [{ media_id: 'med_1' }],
        })}
        connection={conn}
        media={media}
        linkPreview={linkPreview}
      >
        <LinkProbe />
      </FacebookPreviewRoot>,
    );
    expect(inPreview().getByText('no link')).toBeDefined();
  });
});

describe('<FacebookPostPreview> caption and frame', () => {
  it('folds a long caption at "See more" and unfolds it in place', () => {
    fakeTextLayout(40);
    const body = 'Our first week in the new shop, in four photos. '.repeat(4).trim();
    render(<FacebookPostPreview variant={fbVariant({ body })} connection={conn} />);

    fireEvent.click(inPreview().getByRole('button', { name: 'See more' }));

    expect(inPreview().getByText(body, { exact: false }).textContent).toContain(body);
    expect(inPreview().getByRole('button', { name: 'See less' })).toBeDefined();
  });

  it('shows a caption as text, never as markup', () => {
    render(
      <FacebookPostPreview
        variant={fbVariant({ body: '<img src=x onerror=alert(1)> #embercoffee' })}
        connection={conn}
      />,
    );
    expect(previewBody().querySelector('img[src="x"]')).toBeNull();
    expect(inPreview().getByText('#embercoffee')).toBeDefined();
  });

  it('highlights the caption from tokenizeCaption: a bare domain stops before the full stop', () => {
    render(
      <FacebookPostPreview
        variant={fbVariant({ body: 'Menu at embercoffee.com/menu. #embercoffee' })}
        connection={conn}
      />,
    );
    const highlighted = Array.from(
      previewBody().querySelectorAll<HTMLElement>('span[style*="--pr-fb-link"]'),
      (span) => span.textContent,
    );
    expect(highlighted).toEqual(['embercoffee.com/menu', '#embercoffee']);
  });

  it('shows Like, Comment and Share, never with a count', () => {
    render(<FacebookPostPreview variant={fbVariant({ body: 'Hi' })} connection={conn} />);
    const actions = inPreview().getByRole('group', { name: 'Post actions' });
    expect(actions.textContent).toBe('LikeCommentShare');
    expect(within(actions).queryByText(/\d/)).toBeNull();
  });

  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['auto', 'light dark'],
    ['inherit', ''],
  ] as const)('sets the %s theme on the card', (theme, colorScheme) => {
    const { container } = render(
      <FacebookPostPreview variant={fbVariant({ body: 'Hi' })} connection={conn} theme={theme} />,
    );
    expect(cardOf(container).style.colorScheme).toBe(colorScheme);
  });

  it("prompts for a post when there's nothing to show yet", () => {
    render(<FacebookPostPreview variant={fbVariant()} connection={conn} />);
    expect(inPreview().getByText("What's on your mind?")).toBeDefined();
  });
});
