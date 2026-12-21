import type { YouTubePostVariant } from '@postrun/js';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  cardOf,
  connection,
  fakeTextLayout,
  inPreview,
  previewBody,
  processingMedia,
  readyMedia,
  readyVideo,
} from '../test-helpers';
import { YouTubeUploadNotice } from './UploadNotice';
import { YouTubePostPreview } from './YouTubePostPreview';

beforeAll(() => {
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    configurable: true,
    value: Observer,
  });
});

afterAll(() => {
  // @ts-expect-error — remove the test-only stub.
  delete window.ResizeObserver;
});

afterEach(() => {
  vi.restoreAllMocks();
});

const channel = connection({
  platform: 'youtube',
  username: 'acmestudio',
  external_account_name: 'Acme Studio',
});

function variant(
  settings: YouTubePostVariant['settings'] = {},
  over: Partial<YouTubePostVariant> = {},
): YouTubePostVariant {
  return {
    platform: 'youtube',
    connection_id: 'conn_1',
    body: 'Everything we shipped this week.',
    media: [{ media_id: 'med_video' }],
    settings: { title: 'Launch day', ...settings },
    ...over,
  };
}

const video = readyVideo('med_video', 'youtube');
const thumbnail = readyMedia('med_thumb', 'youtube');
const processingVideo = { ...processingMedia('med_wip'), kind: 'video' as const };

function watchPage(settings: YouTubePostVariant['settings'] = {}, over: Partial<YouTubePostVariant> = {}, media = [video]) {
  return render(
    <YouTubePostPreview variant={variant(settings, over)} connection={channel} media={media} postType="video" />,
  );
}

function short(settings: YouTubePostVariant['settings'] = {}, over: Partial<YouTubePostVariant> = {}, media = [video]) {
  return render(
    <YouTubePostPreview variant={variant(settings, over)} connection={channel} media={media} postType="short" />,
  );
}

describe('YouTubePostPreview: watch page', () => {
  it('shows the title, the channel name and the description', () => {
    watchPage();

    expect(inPreview().getByRole('heading', { name: 'Launch day' })).not.toBeNull();
    expect(inPreview().getByText('Acme Studio')).not.toBeNull();
    expect(inPreview().getByText('Everything we shipped this week.')).not.toBeNull();
  });

  it('shows the title as YouTube stores it, without surrounding spaces', () => {
    watchPage({ title: '  Launch day  ' });

    expect(inPreview().getByRole('heading').textContent).toBe('Launch day');
  });

  it('invents nothing: no views, dates, subscriber counts or placeholder names', () => {
    const { container } = watchPage();

    expect(inPreview().getByText('@acmestudio')).not.toBeNull();
    expect(cardOf(container).textContent).not.toMatch(/views|ago|Just now|subscribers|Your name|Untitled/i);
    expect(cardOf(container).textContent?.replace('0:05', '')).not.toMatch(/\d/);
  });

  it("shows the video's own length on the player", () => {
    watchPage();

    expect(inPreview().getByRole('button', { name: 'Play video' }).textContent).toBe('0:05');
  });

  it('uses the custom thumbnail as the poster, under the play button', () => {
    watchPage({ thumbnail_media_id: 'med_thumb' }, {}, [video, thumbnail]);

    expect(previewBody().querySelector('img[src="https://cdn.test/med_thumb.jpg"]')).not.toBeNull();
    expect(previewBody().querySelector('video')).toBeNull();
    expect(inPreview().getByRole('button', { name: 'Play video' })).not.toBeNull();
  });

  it("falls back to the video's own first frame without a thumbnail", () => {
    watchPage();

    expect(previewBody().querySelector('video')?.getAttribute('src')).toBe('https://cdn.test/med_video.mp4#t=0.1');
  });

  it('plays the video inline from the play button', () => {
    watchPage({ thumbnail_media_id: 'med_thumb' }, {}, [video, thumbnail]);

    fireEvent.click(inPreview().getByRole('button', { name: 'Play video' }));

    const player = previewBody().querySelector('video');
    expect(player?.getAttribute('src')).toBe('https://cdn.test/med_video.mp4');
    expect(player?.hasAttribute('controls')).toBe(true);
  });

  it('shows where the video will go before one is attached', () => {
    watchPage({}, { media: [] }, []);

    expect(inPreview().getByText('Your video will appear here')).not.toBeNull();
    expect(inPreview().queryByRole('button', { name: 'Play video' })).toBeNull();
  });

  it('says the video is processing until its YouTube rendition is ready', () => {
    watchPage({}, { media: [{ media_id: 'med_wip' }] }, [processingVideo]);

    expect(inPreview().getByText('Processing video…')).not.toBeNull();
    expect(inPreview().queryByRole('button', { name: 'Play video' })).toBeNull();
  });

  it('shows the thumbnail while the video is still processing', () => {
    watchPage(
      { thumbnail_media_id: 'med_thumb' },
      { media: [{ media_id: 'med_wip' }] },
      [processingVideo, thumbnail],
    );

    expect(previewBody().querySelector('img[src="https://cdn.test/med_thumb.jpg"]')).not.toBeNull();
    expect(inPreview().getByText('Processing video…')).not.toBeNull();
    expect(inPreview().queryByRole('button', { name: 'Play video' })).toBeNull();
  });

  it('keeps the title slot, unnamed by any placeholder, until a title is written', () => {
    const { container } = watchPage({ title: undefined });

    expect(inPreview().getByRole('heading', { name: 'No title yet' })).not.toBeNull();
    expect(cardOf(container).textContent).not.toMatch(/Untitled/i);
  });

  it("shows the visibility where YouTube's description box shows views and date", () => {
    const { rerender } = watchPage({ privacy_status: 'unlisted' });
    expect(inPreview().getByText('Unlisted')).not.toBeNull();

    rerender(
      <YouTubePostPreview variant={variant({ privacy_status: 'private' })} connection={channel} media={[video]} />,
    );
    expect(inPreview().getByText('Private')).not.toBeNull();

    rerender(
      <YouTubePostPreview variant={variant({ privacy_status: 'public' })} connection={channel} media={[video]} />,
    );
    expect(inPreview().getByText('Public')).not.toBeNull();
    expect(inPreview().queryByText('Unlisted')).toBeNull();
  });

  it("shows YouTube's altered-content label only when disclosed", () => {
    const { rerender } = watchPage({ contains_synthetic_media: true });
    const section = inPreview().getByRole('region', { name: 'How this was made' });
    expect(section.textContent).toContain('Altered or synthetic content');

    rerender(
      <YouTubePostPreview variant={variant({ contains_synthetic_media: false })} connection={channel} media={[video]} />,
    );
    expect(inPreview().queryByRole('region', { name: 'How this was made' })).toBeNull();
  });

  it('turns comments off for a video made for kids', () => {
    const { rerender } = watchPage({ self_declared_made_for_kids: true });
    expect(inPreview().getByText('Comments are turned off.')).not.toBeNull();

    rerender(
      <YouTubePostPreview variant={variant({ self_declared_made_for_kids: false })} connection={channel} media={[video]} />,
    );
    expect(inPreview().queryByText('Comments are turned off.')).toBeNull();
  });

  it('drops the description box when there is nothing to put in it', () => {
    watchPage({}, { body: '' });

    expect(inPreview().queryByRole('button', { name: 'more' })).toBeNull();
    expect(inPreview().queryByText('Everything we shipped this week.')).toBeNull();
  });

  it('folds a long description at three lines and opens it on "more"', () => {
    fakeTextLayout(40);
    const body = 'Everything we shipped this week, in one place. '.repeat(6);
    watchPage({}, { body });

    fireEvent.click(inPreview().getByRole('button', { name: 'more' }));

    expect(inPreview().getByText(body.trimEnd(), { exact: false })).not.toBeNull();
    expect(inPreview().getByRole('button', { name: 'Show less' })).not.toBeNull();
  });
});

describe('YouTubePostPreview: Short', () => {
  it('shows a Short as the Shorts player, with the @handle', () => {
    short();

    expect(inPreview().getByText('@acmestudio')).not.toBeNull();
    expect(inPreview().queryByRole('button', { name: 'Play video' })).toBeNull();
    expect(inPreview().queryByRole('heading')).toBeNull();
  });

  it("follows a fetched variant's own post type", () => {
    render(
      <YouTubePostPreview variant={{ ...variant(), post_type: 'short' }} connection={channel} media={[video]} />,
    );

    expect(inPreview().getByText('@acmestudio')).not.toBeNull();
  });

  it('shows what the rail shows on a new Short: no invented counts', () => {
    const { container } = short();

    expect(inPreview().getByText('Like')).not.toBeNull();
    expect(inPreview().getByText('Share')).not.toBeNull();
    expect(cardOf(container).textContent).not.toMatch(/views|ago|Remix|Original sound|Your name/i);
  });

  it('shows the shape of the Short before its video is attached', () => {
    short({}, { media: [] }, []);

    expect(inPreview().getByText('Your Short will appear here')).not.toBeNull();
  });

  it("opens a Short's full title, label and description from its title", () => {
    const title = 'A title long enough that the Shorts player cuts it off at one line';
    short({ title, privacy_status: 'unlisted', contains_synthetic_media: true });

    fireEvent.click(inPreview().getByRole('button', { name: title }));
    const sheet = inPreview().getByRole('region', { name: 'Description' });
    expect(sheet.textContent).toContain(title);
    expect(sheet.textContent).toContain('Unlisted');
    expect(sheet.textContent).toContain('Everything we shipped this week.');
    expect(sheet.textContent).toContain('Altered or synthetic content');

    fireEvent.keyDown(sheet, { key: 'Escape' });
    expect(inPreview().queryByRole('region', { name: 'Description' })).toBeNull();
    expect((previewBody().getRootNode() as ShadowRoot).activeElement).toBe(inPreview().getByRole('button', { name: title }));
  });

  it('still opens the description of a Short with no title yet', () => {
    short({ title: undefined });

    fireEvent.click(inPreview().getByRole('button', { name: 'Description' }));

    expect(inPreview().getByRole('region', { name: 'Description' }).textContent).toContain(
      'Everything we shipped this week.',
    );
  });
});

describe('YouTubeUploadNotice', () => {
  it("shows YouTube's required warning verbatim, linking the Terms", () => {
    const { container } = render(<YouTubeUploadNotice />);

    expect(container.textContent).toContain(
      "By clicking 'upload,' you certify that the content you are uploading complies with the YouTube Terms of Service (including the YouTube Community Guidelines) at https://www.youtube.com/t/terms. Please be sure not to violate others' copyright or privacy rights.",
    );
    expect(
      screen.getByRole('link', { name: 'https://www.youtube.com/t/terms' }).getAttribute('href'),
    ).toBe('https://www.youtube.com/t/terms');
  });
});
