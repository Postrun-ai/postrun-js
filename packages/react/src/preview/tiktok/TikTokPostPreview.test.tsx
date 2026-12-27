import type {
  PostVariant,
  TikTokCreatorInfo,
  TikTokPostVariant,
} from '@postrun/js';
import { fireEvent, render } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  cardOf,
  inPreview,
  previewBody,
  processingMedia,
  readyMedia,
  readyVideo,
} from '../test-helpers';
import { TikTokPostPreview } from './TikTokPostPreview';

// Embla reads `ownerWindow.matchMedia` (the jsdom window), which jsdom omits —
// define it on `window` directly so the carousel can mount in tests.
beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
  // Embla observes slides + resizes with these (absent in jsdom).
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

const creatorInfo: TikTokCreatorInfo = {
  creator: { nickname: 'Acme Studio', username: 'acmestudio', avatar_url: null },
  privacy_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
  interaction: { comment: true, duet: true, stitch: false },
  max_video_duration_sec: 600,
};

function ttVariant(
  overrides: Partial<TikTokPostVariant> = {},
): TikTokPostVariant {
  return {
    platform: 'tiktok',
    connection_id: 'conn_1',
    body: 'spring shoot',
    media: [{ media_id: 'med_1' }],
    settings: {},
    ...overrides,
  };
}

const videoMedia = [readyVideo('med_1', 'tiktok')];
const photoMedia = [readyMedia('a', 'tiktok'), readyMedia('b', 'tiktok')];

describe('<TikTokPostPreview>', () => {
  it('renders the handle (no @), caption and music row', () => {
    render(
      <TikTokPostPreview variant={ttVariant()} creatorInfo={creatorInfo} media={videoMedia} />,
    );
    expect(inPreview().getByText('acmestudio')).toBeDefined();
    expect(inPreview().getByText(/spring shoot/)).toBeDefined();
    expect(inPreview().getByText(/Original sound - Acme Studio/)).toBeDefined();
  });

  it('shows dashes for counts (never fabricated numbers)', () => {
    render(
      <TikTokPostPreview variant={ttVariant()} creatorInfo={creatorInfo} media={videoMedia} />,
    );
    // like / comment / bookmark / share
    expect(inPreview().getAllByText('‑‑‑')).toHaveLength(4);
  });

  it('renders a <video> for a video post', () => {
    render(
      <TikTokPostPreview variant={ttVariant()} creatorInfo={creatorInfo} media={videoMedia} />,
    );
    expect(previewBody().querySelector('video')).not.toBeNull();
  });

  it('renders an image carousel for a photo post', () => {
    render(
      <TikTokPostPreview
        variant={ttVariant({ media: [{ media_id: 'a' }, { media_id: 'b' }] })}
        creatorInfo={creatorInfo}
        media={photoMedia}
      />,
    );
    expect(previewBody().querySelector('video')).toBeNull();
    expect(previewBody().querySelectorAll('img').length).toBeGreaterThan(0);
  });

  it('shows the AIGC label only when is_ai_generated is set', () => {
    const { rerender } = render(
      <TikTokPostPreview variant={ttVariant()} creatorInfo={creatorInfo} media={videoMedia} />,
    );
    expect(inPreview().queryByText('Creator labeled as AI-generated')).toBeNull();

    rerender(
      <TikTokPostPreview
        variant={ttVariant({ settings: { is_ai_generated: true } })}
        creatorInfo={creatorInfo}
        media={videoMedia}
      />,
    );
    expect(inPreview().getByText('Creator labeled as AI-generated')).toBeDefined();
  });

  it('shows the commercial label from the disclosure toggles', () => {
    const { rerender } = render(
      <TikTokPostPreview
        variant={ttVariant({ settings: { is_brand_organic: true } })}
        creatorInfo={creatorInfo}
        media={videoMedia}
      />,
    );
    expect(inPreview().getByText('Promotional content')).toBeDefined();

    rerender(
      <TikTokPostPreview
        variant={ttVariant({ settings: { is_branded_content: true } })}
        creatorInfo={creatorInfo}
        media={videoMedia}
      />,
    );
    expect(inPreview().getByText('Paid partnership')).toBeDefined();
  });

  it('shows a processing skeleton when the asset is still processing', () => {
    render(
      <TikTokPostPreview
        variant={ttVariant()}
        creatorInfo={creatorInfo}
        media={[processingMedia('med_1')]}
      />,
    );
    expect(inPreview().getByText('Processing media…')).toBeDefined();
  });

  it('shows the empty state when there is no media', () => {
    render(
      <TikTokPostPreview
        variant={ttVariant({ media: [] })}
        creatorInfo={creatorInfo}
        media={[]}
      />,
    );
    expect(inPreview().getByText('No media yet')).toBeDefined();
  });

  it('accepts a FETCHED (read-shape) variant straight from the API', () => {
    const fetched: Extract<PostVariant, { platform: 'tiktok' }> = {
      platform: 'tiktok',
      post_type: 'video',
      id: 'pv_tt1',
      object: 'post_variant',
      connection_id: 'conn_1',
      body: 'fetched tiktok post',
      status: 'draft',
      result: null,
      error: null,
      warnings: [],
      supported_actions: [],
      platform_status: null,
      approved_at: null,
      media: [
        {
          media_id: 'med_1',
          position: 0,
          alt_text_override: null,
          media: readyVideo('med_1', 'tiktok'),
        },
      ],
      settings: {},
    };
    // No `media` prop — the read variant carries its asset inline.
    render(<TikTokPostPreview variant={fetched} creatorInfo={creatorInfo} />);
    expect(inPreview().getByText(/fetched tiktok post/)).toBeDefined();
  });

  describe('media overlay and click', () => {
    const overlay = (item: { id: string }) => <span data-testid="overlay">{item.id}</span>;
    const overlaid = () => inPreview().getAllByTestId('overlay').map((el) => el.textContent);

    function renderPost(ids: string[], media: typeof photoMedia) {
      const onMediaClick = vi.fn();
      render(
        <TikTokPostPreview
          variant={ttVariant({ media: ids.map((media_id) => ({ media_id })) })}
          creatorInfo={creatorInfo}
          media={media}
          mediaOverlay={overlay}
          onMediaClick={onMediaClick}
        />,
      );
      return onMediaClick;
    }

    it('draws the overlay over the video; a click on the caption is not a media click', () => {
      const onMediaClick = renderPost(['med_1'], videoMedia);
      expect(overlaid()).toEqual(['med_1']);

      fireEvent.click(inPreview().getByText(/spring shoot/));
      expect(onMediaClick).not.toHaveBeenCalled();

      fireEvent.click(inPreview().getByRole('button', { name: 'Video' }));
      expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'med_1' }));
    });

    it('draws the overlay on every photo and reports the clicked one', () => {
      const onMediaClick = renderPost(['a', 'b'], photoMedia);
      expect(overlaid()).toEqual(['a', 'b']);
      fireEvent.click(inPreview().getAllByRole('button', { name: 'Photo' })[1]!);
      expect(onMediaClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
    });
  });

  describe('hideCounts and theme', () => {
    it('shows the rail’s icons without counts or dashes with hideCounts', () => {
      render(
        <TikTokPostPreview
          variant={ttVariant()}
          creatorInfo={creatorInfo}
          media={videoMedia}
          hideCounts
        />,
      );
      expect(inPreview().queryAllByText('‑‑‑')).toHaveLength(0);
      expect(previewBody().querySelectorAll('svg').length).toBeGreaterThanOrEqual(4);
    });

    it('stays dark whatever the host’s scheme', () => {
      const { container } = render(
        <TikTokPostPreview variant={ttVariant()} creatorInfo={creatorInfo} media={videoMedia} />,
      );
      expect(cardOf(container).style.colorScheme).toBe('dark');
    });
  });

  it('highlights the caption from tokenizeCaption: no trailing dot on a tag', () => {
    render(
      <TikTokPostPreview
        variant={ttVariant({ body: 'Fresh #oatlatte. Shot with @acme.studio.' })}
        creatorInfo={creatorInfo}
        media={videoMedia}
      />,
    );
    expect(inPreview().getByText('#oatlatte')).toBeDefined();
    expect(inPreview().getByText('@acme.studio')).toBeDefined();
  });
});
