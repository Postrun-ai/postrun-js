import type { LinkedInPostVariant, PostVariant } from '@postrun/js';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  cardOf,
  hostOf,
  connection,
  inPreview,
  previewBody,
  readyMedia,
  readyVideo,
} from '../test-helpers';
import { LinkedInPostPreview } from './LinkedInPostPreview';

const conn = connection({
  platform: 'linkedin',
  external_account_name: 'Acme Studio',
  username: 'acmestudio',
  avatar_url: 'https://cdn.test/acme.png',
});
const HEADLINE = 'Founder & CEO at Acme';
const image = [readyMedia('m1', 'linkedin', { alt_text: 'a cat' })];

function liVariant(
  overrides: Partial<LinkedInPostVariant> = {},
): LinkedInPostVariant {
  return {
    platform: 'linkedin',
    connection_id: 'conn_1',
    body: '',
    media: [],
    settings: { visibility: 'PUBLIC' },
    ...overrides,
  };
}

describe('<LinkedInPostPreview>', () => {
  it('renders the author name, headline and body', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({ body: 'big news today' })}
        connection={conn} headline={HEADLINE} verified
      />,
    );
    expect(inPreview().getByText('Acme Studio')).toBeDefined();
    expect(inPreview().getByText('Founder & CEO at Acme')).toBeDefined();
    expect(inPreview().getByText(/big news today/)).toBeDefined();
  });

  it('shows the public globe icon for PUBLIC visibility', () => {
    render(<LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified />);
    expect(inPreview().getByLabelText('Public')).toBeDefined();
  });

  it('shows the connections icon for CONNECTIONS visibility', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({
          settings: { visibility: 'CONNECTIONS' },
        })}
        connection={conn} headline={HEADLINE} verified
      />,
    );
    expect(inPreview().getByLabelText('Connections')).toBeDefined();
  });

  it('renders a media image', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({ media: [{ media_id: 'm1' }] })}
        connection={conn} headline={HEADLINE} verified
        media={image}
      />,
    );
    expect(inPreview().getByAltText('a cat')).toBeDefined();
  });

  it('renders the static action bar by default', () => {
    render(<LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified />);
    expect(inPreview().getByText('Like')).toBeDefined();
    expect(inPreview().getByText('Repost')).toBeDefined();
  });

  it('sets color-scheme dark when theme is dark (palette via light-dark())', () => {
    const { container } = render(
      <LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified theme="dark" />,
    );
    const card = cardOf(container);
    expect(card.style.colorScheme).toBe('dark');
    expect(hostOf(container).style.getPropertyValue('--pr-li-bg')).toContain('light-dark');
  });

  it('follows the OS color scheme by default (auto → color-scheme: light dark)', () => {
    const { container } = render(
      <LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified />,
    );
    const card = cardOf(container);
    expect(card.style.colorScheme).toBe('light dark');
  });

  it('forwards className for customer styling', () => {
    const { container } = render(
      <LinkedInPostPreview
        variant={liVariant()}
        connection={conn} headline={HEADLINE} verified
        className="my-li"
      />,
    );
    expect(container.firstElementChild?.className).toContain('my-li');
  });

  it('dispatches to the article card when an article sub-object is present', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({
          settings: {
            visibility: 'PUBLIC',
            article: { source: 'https://acme.com/x', title: 'We launched' },
          },
        })}
        connection={conn} headline={HEADLINE} verified
      />,
    );
    expect(inPreview().getByText('We launched')).toBeDefined();
    expect(inPreview().getByText('acme.com')).toBeDefined();
  });

  it('dispatches to the poll when a poll sub-object is present', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({
          settings: {
            visibility: 'PUBLIC',
            poll: { question: 'Best day?', options: ['Mon', 'Fri'], duration: 'ONE_DAY' },
          },
        })}
        connection={conn} headline={HEADLINE} verified
      />,
    );
    expect(inPreview().getByText('Best day?')).toBeDefined();
    expect(inPreview().getByText('Mon')).toBeDefined();
  });

  it('accepts a FETCHED (read-shape) variant straight from the API', () => {
    const fetched: Extract<PostVariant, { platform: 'linkedin' }> = {
      platform: 'linkedin',
      post_type: 'text',
      content_kind: 'text',
      id: 'pv_li1',
      object: 'post_variant',
      connection_id: 'conn_1',
      body: 'fetched linkedin post',
      status: 'draft',
      result: null,
      error: null,
      warnings: [],
      supported_actions: [],
      platform_status: null,
      media: [],
      settings: { visibility: 'PUBLIC' },
    };
    render(<LinkedInPostPreview variant={fetched} connection={conn} headline={HEADLINE} verified />);
    expect(inPreview().getByText(/fetched linkedin post/)).toBeDefined();
  });

  it('shows a muted placeholder body when the post is empty', () => {
    render(<LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified />);
    expect(inPreview().getByText('What do you want to talk about?')).toBeDefined();
  });

  it('pins the card to a stable width so empty and populated cards match (zero shift)', () => {
    const { container } = render(
      <LinkedInPostPreview variant={liVariant()} connection={conn} headline={HEADLINE} verified />,
    );
    const host = hostOf(container);
    expect(host.style.width).toBe('100%');
    expect(host.style.maxWidth).toBe('552px');
  });

  it('hides the placeholder once there is a body', () => {
    render(
      <LinkedInPostPreview variant={liVariant({ body: 'hello' })} connection={conn} headline={HEADLINE} verified />,
    );
    expect(inPreview().queryByText('What do you want to talk about?')).toBeNull();
  });

  it('hides the placeholder when only media is present', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({ media: [{ media_id: 'm1' }] })}
        connection={conn} headline={HEADLINE} verified
        media={image}
      />,
    );
    expect(inPreview().queryByText('What do you want to talk about?')).toBeNull();
  });

  it('dispatches to the document card when a document sub-object is present', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({
          settings: {
            visibility: 'PUBLIC',
            document: { title: 'Q3 Deck.pdf' },
          },
        })}
        connection={conn} headline={HEADLINE} verified
      />,
    );
    expect(inPreview().getByText('Q3 Deck.pdf')).toBeDefined();
  });

  describe('media overlay and click', () => {
    const ids = (count: number) => Array.from({ length: count }, (_, i) => `m${i + 1}`);
    const overlay = (item: { id: string }) => <span data-testid="overlay">{item.id}</span>;
    const overlaid = () => inPreview().getAllByTestId('overlay').map((el) => el.textContent);

    function renderPhotos(count: number, onMediaClick = vi.fn()) {
      render(
        <LinkedInPostPreview
          variant={liVariant({ media: ids(count).map((media_id) => ({ media_id })) })}
          connection={conn}
          media={ids(count).map((id) => readyMedia(id, 'linkedin'))}
          mediaOverlay={overlay}
          onMediaClick={onMediaClick}
        />,
      );
      return onMediaClick;
    }

    it.each([1, 2, 3, 4])('draws the overlay once per photo with %i photos', (count) => {
      renderPhotos(count);
      expect(overlaid()).toEqual(ids(count));
    });

    it('draws the overlay on the four visible tiles only when photos are hidden', () => {
      renderPhotos(6);
      expect(overlaid()).toEqual(ids(4));
    });

    it('reports the clicked tile, and the first hidden photo from the "+N" tile', () => {
      const onMediaClick = renderPhotos(6);

      fireEvent.click(inPreview().getAllByRole('button', { name: 'Photo' })[1]!);
      expect(onMediaClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'm2' }));

      expect(inPreview().getByText('+2')).toBeDefined();
      fireEvent.click(inPreview().getByRole('button', { name: '2 more photos' }));
      expect(onMediaClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'm5' }));
    });

    it('draws the overlay over a video', () => {
      render(
        <LinkedInPostPreview
          variant={liVariant({ media: [{ media_id: 'v1' }] })}
          connection={conn}
          media={[readyVideo('v1', 'linkedin')]}
          mediaOverlay={overlay}
        />,
      );
      expect(overlaid()).toEqual(['v1']);
    });

    it.each([
      ['document page', { document: { title: 'Q3 Deck.pdf' } }],
      ['article thumbnail', { article: { source: 'https://acme.com/x', title: 'We launched' } }],
    ])('draws the overlay on the %s', (_, unit) => {
      renderUnit(unit);
      expect(overlaid()).toEqual(['m1']);
    });

    function renderUnit(unit: Omit<NonNullable<LinkedInPostVariant['settings']>, 'visibility'>) {
      render(
        <LinkedInPostPreview
          variant={liVariant({
            media: [{ media_id: 'm1' }],
            settings: { ...unit, visibility: 'PUBLIC' },
          })}
          connection={conn}
          media={image}
          mediaOverlay={overlay}
        />,
      );
    }
  });

  describe('hideCounts and theme', () => {
    it('drops the poll’s vote count with hideCounts', () => {
      render(
        <LinkedInPostPreview
          variant={liVariant({
            settings: {
              visibility: 'PUBLIC',
              poll: { question: 'Best day?', options: ['Mon', 'Fri'], duration: 'ONE_DAY' },
            },
          })}
          connection={conn}
          hideCounts
        />,
      );
      expect(inPreview().queryByText(/votes/)).toBeNull();
      expect(inPreview().getByText('1 day left')).toBeDefined();
    });

    it('follows the host’s color-scheme with theme="inherit"', () => {
      const { container } = render(
        <LinkedInPostPreview variant={liVariant()} connection={conn} theme="inherit" />,
      );
      const card = cardOf(container);
      expect(card.style.colorScheme).toBe('');
      expect(hostOf(container).style.getPropertyValue('--pr-li-bg')).toContain('light-dark');
    });
  });

  it('highlights the caption from tokenizeCaption: a link stops before the full stop', () => {
    render(
      <LinkedInPostPreview
        variant={liVariant({ body: 'Read https://acme.com/launch. #team' })}
        connection={conn}
      />,
    );
    const link = inPreview().getByRole('link', { name: 'https://acme.com/launch' });
    expect(link.getAttribute('href')).toBe('https://acme.com/launch');
    expect(inPreview().getByText('#team')).toBeDefined();
  });

  it('leaves a click on a video to its own controls', () => {
    const onMediaClick = vi.fn();
    render(
      <LinkedInPostPreview
        variant={liVariant({ media: [{ media_id: 'v1' }] })}
        connection={conn}
        media={[readyVideo('v1', 'linkedin')]}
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
});
