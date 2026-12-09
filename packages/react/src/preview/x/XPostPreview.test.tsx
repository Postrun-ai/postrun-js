import type { PostVariant, XPostVariant } from '@postrun/js';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TweetBody } from 'react-tweet';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  cardOf,
  connection,
  mediaAsset,
  processingMedia,
  readyMedia,
  readyVideo,
  stubEmblaGlobals,
} from '../test-helpers';
import { XPostPreview, XPreviewRoot, useXPreview } from './XPostPreview';

const HOSTILE = 'a & b <img src=x onerror=alert(1)>';

const conn = connection({
  platform: 'x',
  external_account_name: 'Acme Studio',
  username: 'acmestudio',
  avatar_url: 'https://cdn.test/acme.png',
});
const image = [readyMedia('m1', 'x', { alt_text: 'a cat' })];

function xVariant(overrides: Partial<XPostVariant> = {}): XPostVariant {
  return {
    platform: 'x',
    connection_id: 'conn_1',
    body: '',
    media: [],
    settings: {},
    ...overrides,
  };
}

let unstubEmbla: () => void;
beforeAll(() => {
  unstubEmbla = stubEmblaGlobals();
});
afterAll(() => unstubEmbla());

const ids = (count: number) => Array.from({ length: count }, (_, i) => `m${i + 1}`);

/** `count` photos, each with an overlay showing its id. */
function renderPhotos(count: number, onMediaClick = vi.fn()) {
  render(
    <XPostPreview
      variant={xVariant({ media: ids(count).map((media_id) => ({ media_id })) })}
      connection={conn}
      media={ids(count).map((id) => readyMedia(id, 'x'))}
      mediaOverlay={(item) => <span data-testid="overlay">{item.id}</span>}
      onMediaClick={onMediaClick}
    />,
  );
  return onMediaClick;
}

/** A single-image variant referencing `m1`. */
function withImage(over: Partial<XPostVariant> = {}): XPostVariant {
  return xVariant({ media: [{ media_id: 'm1' }], ...over });
}

describe('<XPostPreview>', () => {
  it('derives the name/handle/avatar from the connection and renders the body', () => {
    render(
      <XPostPreview
        variant={xVariant({ body: 'shipping day' })}
        connection={conn}
        verified
      />,
    );

    expect(screen.getByText('Acme Studio')).toBeDefined();
    expect(screen.getByText(/acmestudio/)).toBeDefined();
    expect(screen.getByText(/shipping day/)).toBeDefined();
  });

  it('defaults to no data-theme (auto / inherit)', () => {
    const { container } = render(
      <XPostPreview variant={xVariant()} connection={conn} />,
    );
    expect(container.firstElementChild?.getAttribute('data-theme')).toBeNull();
  });

  it('sets data-theme="dark" when theme is dark', () => {
    const { container } = render(
      <XPostPreview variant={xVariant()} connection={conn} theme="dark" />,
    );
    expect(container.firstElementChild?.getAttribute('data-theme')).toBe('dark');
  });

  it('forwards className to the wrapper for customer styling', () => {
    const { container } = render(
      <XPostPreview variant={xVariant()} connection={conn} className="my-preview" />,
    );
    expect(container.firstElementChild?.className).toContain('my-preview');
  });

  it('lets the customer override internal components (e.g. the avatar)', () => {
    render(
      <XPostPreview
        variant={xVariant()}
        connection={conn}
        components={{
          AvatarImg: (props) => <img {...props} data-testid="custom-avatar" />,
        }}
      />,
    );
    expect(screen.getByTestId('custom-avatar')).toBeDefined();
  });

  it('renders a media image with its alt text (from the asset)', () => {
    render(<XPostPreview variant={withImage()} connection={conn} media={image} />);
    expect(screen.getByAltText('a cat')).toBeDefined();
  });

  it("renders media with the ORIGINAL rendition src, not react-tweet's CDN transform", () => {
    const asset = mediaAsset('m1', {
      per_platform: {
        x: {
          status: 'ready',
          url: 'https://cdn.customer.com/photo.jpg',
          width: 1200,
          height: 800,
          bytes: 1,
          warnings: [],
          errors: [],
        },
      },
    });
    render(<XPostPreview variant={withImage()} connection={conn} media={[asset]} />);
    const img = screen.getByAltText('Image');
    expect(img.getAttribute('src')).toBe('https://cdn.customer.com/photo.jpg');
  });

  it('renders a relative rendition url instead of crashing', () => {
    const asset = mediaAsset('m1', {
      per_platform: {
        x: {
          status: 'ready',
          url: '/uploads/photo.jpg',
          width: 1200,
          height: 800,
          bytes: 1,
          warnings: [],
          errors: [],
        },
      },
    });
    render(<XPostPreview variant={withImage()} connection={conn} media={[asset]} />);
    const img = screen.getByAltText('Image');
    expect(img.getAttribute('src')).toBe('/uploads/photo.jpg');
  });

  it("uses the variant media's alt_text_override over the asset alt_text", () => {
    render(
      <XPostPreview
        variant={withImage({
          media: [{ media_id: 'm1', alt_text_override: 'from the override' }],
        })}
        connection={conn}
        media={image}
      />,
    );
    expect(screen.getByAltText('from the override')).toBeDefined();
  });

  it('renders the quoted card from quotedTweet', () => {
    render(
      <XPostPreview
        variant={xVariant({ settings: { quote_tweet_id: '123' } })}
        connection={conn}
        quotedTweet={{ name: 'Quoted Co', username: 'quotedco', body: 'original take' }}
      />,
    );
    expect(screen.getByText(/original take/)).toBeDefined();
  });

  it('renders reply context when a reply and parent handle are present', () => {
    render(
      <XPostPreview
        variant={xVariant({ settings: { reply: { in_reply_to_tweet_id: '9' } } })}
        connection={conn}
        replyToHandle="someone"
      />,
    );
    expect(screen.getByText(/Replying to/i)).toBeDefined();
  });

  it('accepts a FETCHED (read-shape) variant with enriched media inline', () => {
    const fetched: Extract<PostVariant, { platform: 'x' }> = {
      platform: 'x',
      post_type: 'single_image',
      id: 'pv_x1',
      object: 'post_variant',
      connection_id: 'conn_1',
      body: 'shipped from a fetched post',
      status: 'draft',
      result: null,
      error: null,
      warning: null,
      platform_status: null,
      media: [
        {
          media_id: 'm1',
          position: 0,
          alt_text_override: 'inline cat',
          media: readyMedia('m1', 'x'),
        },
      ],
      settings: {},
    };
    // No `media` prop — the read variant carries its asset inline.
    render(<XPostPreview variant={fetched} connection={conn} />);
    expect(screen.getByText(/shipped from a fetched post/)).toBeDefined();
    expect(screen.getByAltText('inline cat')).toBeDefined();
  });

  it("shows X's muted placeholder body when there's no body or media", () => {
    render(<XPostPreview variant={xVariant()} connection={conn} />);
    expect(screen.getByText("What's happening?")).toBeDefined();
  });

  it('does not show the placeholder once a body is present', () => {
    render(<XPostPreview variant={xVariant({ body: 'hi' })} connection={conn} />);
    expect(screen.queryByText("What's happening?")).toBeNull();
  });

  it('does not show the placeholder when only media is present', () => {
    render(<XPostPreview variant={withImage()} connection={conn} media={image} />);
    expect(screen.queryByText("What's happening?")).toBeNull();
  });

  it('shows the processing tile when media is attached but its rendition is not ready', () => {
    render(
      <XPostPreview variant={withImage()} connection={conn} media={[processingMedia('m1')]} />,
    );
    expect(screen.getByText('Processing media…')).toBeDefined();
    expect(screen.queryByText("What's happening?")).toBeNull();
  });

  it('renders a poll with its options and an honest 0-vote footer', () => {
    render(
      <XPostPreview
        variant={xVariant({
          body: 'wdyt?',
          settings: { poll: { options: ['Yes', 'No'], duration_minutes: 1440 } },
        })}
        connection={conn}
      />,
    );
    expect(screen.getByText('Yes')).toBeDefined();
    expect(screen.getByText('No')).toBeDefined();
    expect(screen.getByText(/0 votes · 1 day left/)).toBeDefined();
  });

  describe('the caption is text, never HTML', () => {
    it('shows markup in the body literally', () => {
      const { container } = render(
        <XPostPreview variant={xVariant({ body: HOSTILE })} connection={conn} />,
      );
      expect(container.textContent).toContain(HOSTILE);
      expect(container.querySelector('img[src="x"]')).toBeNull();
    });

    it('hands parts a tweet that react-tweet renders as text', () => {
      function ReactTweetBody() {
        return (
          <div data-testid="react-tweet-body">
            <TweetBody tweet={useXPreview().tweet} />
          </div>
        );
      }
      render(
        <XPreviewRoot variant={xVariant({ body: HOSTILE })} connection={conn}>
          <ReactTweetBody />
        </XPreviewRoot>,
      );
      const body = screen.getByTestId('react-tweet-body');
      expect(body.textContent).toBe(HOSTILE);
      expect(body.querySelector('img')).toBeNull();
    });

    it('shows markup in the quoted post literally', () => {
      const { container } = render(
        <XPostPreview
          variant={xVariant({ settings: { quote_tweet_id: '123' } })}
          connection={conn}
          quotedTweet={{ name: 'Quoted Co', username: 'quotedco', body: `#launch ${HOSTILE}` }}
        />,
      );
      expect(container.textContent).toContain(`#launch ${HOSTILE}`);
      expect(container.querySelector('img[src="x"]')).toBeNull();
    });
  });

  describe('an unpublished post links nowhere', () => {
    it('has no link to an x.com status that does not exist yet', () => {
      const { container } = render(
        <XPostPreview
          variant={withImage({ body: 'hi', media: [{ media_id: 'm1' }, { media_id: 'm2' }] })}
          connection={conn}
          media={[...image, readyMedia('m2', 'x')]}
          verified
        />,
      );
      const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
      expect(hrefs.filter((href) => href?.includes('/status/'))).toEqual([]);
      expect(screen.getByText('Acme Studio')).toBeDefined();
      expect(screen.getByText('@acmestudio')).toBeDefined();
      expect(screen.getByRole('img', { name: 'Verified account' })).toBeDefined();
    });

    it('draws no quoted card without a real quoted post to link to', () => {
      const { container } = render(
        <XPostPreview
          variant={xVariant({ body: 'agreed' })}
          connection={conn}
          quotedTweet={{ name: 'Quoted Co', username: 'quotedco', body: 'original take' }}
        />,
      );
      expect(screen.queryByText(/original take/)).toBeNull();
      expect(container.querySelectorAll('a')).toHaveLength(0);
    });

    it('links a quoted card only to the quoted post', () => {
      const { container } = render(
        <XPostPreview
          variant={xVariant({ body: 'agreed', settings: { quote_tweet_id: '123' } })}
          connection={conn}
          quotedTweet={{ name: 'Quoted Co', username: 'quotedco', body: 'original take' }}
        />,
      );
      const hrefs = Array.from(container.querySelectorAll('a'), (a) => a.getAttribute('href'));
      expect(hrefs.length).toBeGreaterThan(0);
      expect(hrefs.every((href) => href === 'https://x.com/quotedco/status/123')).toBe(true);
    });

    it('shows the video’s first frame instead of a broken poster', () => {
      const { container } = render(
        <XPostPreview
          variant={xVariant({ media: [{ media_id: 'v1' }] })}
          connection={conn}
          media={[readyVideo('v1', 'x')]}
        />,
      );
      const video = container.querySelector('video');
      expect(video?.getAttribute('src')).toBe('https://cdn.test/v1.mp4');
      expect(video?.getAttribute('poster')).toBeNull();
      expect(video?.getAttribute('preload')).toBe('metadata');
      expect(screen.queryByText('Watch on X')).toBeNull();
    });
  });

  describe('media overlay and click', () => {
    it.each([1, 2, 3, 4, 5, 20])('draws the overlay once per photo with %i photos', (count) => {
      renderPhotos(count);
      expect(screen.getAllByTestId('overlay').map((el) => el.textContent)).toEqual(ids(count));
    });

    it('reports the clicked photo', () => {
      const onMediaClick = renderPhotos(3);

      fireEvent.click(screen.getAllByRole('button', { name: 'Photo' })[1]!);
      expect(onMediaClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'm2' }));

      fireEvent.click(screen.getAllByRole('button', { name: 'Photo' })[2]!);
      expect(onMediaClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'm3' }));
      expect(onMediaClick).toHaveBeenCalledTimes(2);
    });

    it('places the overlay over a video too', () => {
      render(
        <XPostPreview
          variant={xVariant({ media: [{ media_id: 'v1' }] })}
          connection={conn}
          media={[readyVideo('v1', 'x')]}
          mediaOverlay={(item) => <span data-testid="overlay">{item.id}</span>}
        />,
      );
      expect(screen.getByTestId('overlay').textContent).toBe('v1');
    });
  });

  describe('five to twenty photos scroll sideways', () => {
    const CARD_PX = 300;
    const GAP_PX = 4;
    const TEXT_START_PX = 68;

    /** jsdom has no layout: give Embla a 500px row of 300px cards, 4px apart,
     * the first where the text starts. */
    function fakeRowLayout() {
      const isCard = (el: HTMLElement) =>
        el.parentElement?.parentElement?.parentElement?.getAttribute('aria-roledescription') ===
        'carousel';
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
        function (this: HTMLElement) {
          return isCard(this) ? CARD_PX : 500;
        },
      );
      vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
        function (this: HTMLElement) {
          const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
          return isCard(this) ? TEXT_START_PX + index * (CARD_PX + GAP_PX) : 0;
        },
      );
    }

    beforeEach(fakeRowLayout);
    afterEach(() => vi.restoreAllMocks());

    const next = () => screen.queryByRole('button', { name: 'Next' });
    const previous = () => screen.queryByRole('button', { name: 'Previous' });

    it.each([
      [4, false],
      [5, true],
      [20, true],
    ])('with %i photos, scrolls sideways: %s', (count, scrolls) => {
      renderPhotos(count);
      expect(screen.queryByRole('group', { name: 'Photos' }) !== null).toBe(scrolls);
      expect(next() !== null).toBe(scrolls);
    });

    it.each([5, 20])('stops on each of %i photos with Next, then hides Next', (count) => {
      renderPhotos(count);
      let stops = 1;
      for (let button = next(); button && stops <= count; button = next()) {
        fireEvent.click(button);
        stops += 1;
      }
      expect(stops).toBe(count);
    });

    it('shows Previous once scrolled, and hides it back at the first photo', () => {
      renderPhotos(5);
      expect(previous()).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      fireEvent.click(screen.getByRole('button', { name: 'Previous' }));

      expect(previous()).toBeNull();
      expect(next()).not.toBeNull();
    });

    it('lays the arrows over the photos, so they never move the text or actions', () => {
      renderPhotos(5);
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      for (const arrow of [next(), previous()]) {
        expect(arrow?.style.position).toBe('absolute');
      }
    });

    it('reports a click on a photo past the first screen', () => {
      const onMediaClick = renderPhotos(20);
      fireEvent.click(screen.getAllByRole('button', { name: 'Photo' })[11]!);
      expect(onMediaClick).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'm12' }));
    });
  });

  describe('hideCounts and theme', () => {
    const pollVariant = () =>
      xVariant({ settings: { poll: { options: ['Yes', 'No'], duration_minutes: 1440 } } });

    it('drops the poll’s vote count with hideCounts', () => {
      render(<XPostPreview variant={pollVariant()} connection={conn} hideCounts />);
      expect(screen.queryByText(/votes/)).toBeNull();
      expect(screen.getByText('1 day left')).toBeDefined();
    });

    it('follows the host’s color-scheme with theme="inherit"', () => {
      const { container } = render(
        <XPostPreview variant={xVariant()} connection={conn} theme="inherit" />,
      );
      const card = cardOf(container);
      expect(card.getAttribute('data-theme')).toBeNull();
      expect(card.querySelector('style')?.textContent).toMatch(
        /--tweet-bg-color: light-dark\(/,
      );
    });

    it('is X’s black in dark mode, not navy', () => {
      const { container } = render(
        <XPostPreview variant={xVariant()} connection={conn} theme="dark" />,
      );
      const card = cardOf(container);
      expect(card.style.colorScheme).toBe('dark');
      expect(card.querySelector('style')?.textContent).toContain(
        '--tweet-bg-color: light-dark(#fff, #000)',
      );
    });
  });

  describe('looks like a post in the X feed today', () => {
    function renderFeedPost() {
      return render(
        <XPostPreview
          variant={withImage({ body: 'shipping day' })}
          connection={conn}
          media={image}
          verified
        />,
      );
    }

    function parentOf(element: HTMLElement): HTMLElement {
      const parent = element.parentElement;
      if (!parent) {
        throw new Error('no parent');
      }
      return parent;
    }

    it('puts the name, @handle and "· now" on one line, with More on the right', () => {
      renderFeedPost();
      const header = parentOf(screen.getByText('Acme Studio'));
      expect(header.textContent).toBe('Acme Studio@acmestudio·now');
      expect(header.lastElementChild?.getAttribute('aria-label')).toBe('More');
    });

    it.each([null, ''])('drops only the "@handle" when the handle is %j: "Name · now"', (username) => {
      render(<XPostPreview variant={xVariant({ body: 'hi' })} connection={{ ...conn, username }} />);
      const header = parentOf(screen.getByText('Acme Studio'));
      expect(header.textContent).toBe('Acme Studio·now');
    });

    it('has no X logo and no Follow button in the header', () => {
      renderFeedPost();
      const header = parentOf(screen.getByText('Acme Studio'));
      const icons = Array.from(header.querySelectorAll('svg'), (svg) =>
        svg.getAttribute('aria-label'),
      );
      expect(icons).toEqual(['Verified account', 'More']);
      expect(screen.queryByText('Follow')).toBeNull();
    });

    it('draws a 40px avatar with the text, media and actions beside it', () => {
      renderFeedPost();
      const avatar = screen.getByAltText('Acme Studio');
      expect(avatar.getAttribute('width')).toBe('40');
      const column = parentOf(avatar).nextElementSibling;
      expect(column?.contains(screen.getByText('shipping day'))).toBe(true);
      expect(column?.contains(screen.getByAltText('a cat'))).toBe(true);
      expect(column?.contains(screen.getByRole('group', { name: 'Post actions' }))).toBe(true);
    });

    it('sets the text at 15px on 20px', () => {
      renderFeedPost();
      const body = screen.getByText('shipping day');
      expect(body.style.fontSize).toBe('15px');
      expect(body.style.lineHeight).toBe('20px');
    });

    it('shows six icon-only actions: reply, repost, like, views, bookmark, share', () => {
      renderFeedPost();
      const actions = screen.getByRole('group', { name: 'Post actions' });
      const names = within(actions)
        .getAllByRole('img')
        .map((icon) => icon.getAttribute('aria-label'));
      expect(names).toEqual(['Reply', 'Repost', 'Like', 'Views', 'Bookmark', 'Share']);
      expect(actions.textContent).toBe('');
    });
  });

  it('highlights the caption from tokenizeCaption, as text that links nowhere', () => {
    const { container } = render(
      <XPostPreview variant={xVariant({ body: 'Fresh #oatlatte. at acme.com' })} connection={conn} />,
    );
    expect(screen.getByText('#oatlatte').tagName).toBe('SPAN');
    expect(screen.getByText('acme.com').tagName).toBe('SPAN');
    expect(container.querySelectorAll('a')).toHaveLength(0);
  });

  it('leaves a click on a video to its own controls', () => {
    const onMediaClick = vi.fn();
    const { container } = render(
      <XPostPreview
        variant={xVariant({ media: [{ media_id: 'v1' }] })}
        connection={conn}
        media={[readyVideo('v1', 'x')]}
        onMediaClick={onMediaClick}
      />,
    );
    const video = container.querySelector('video');
    if (!video) {
      throw new Error('no video');
    }
    fireEvent.click(video);
    expect(onMediaClick).not.toHaveBeenCalled();
    expect(container.querySelector('[role="button"], button')).toBeNull();
  });
});
