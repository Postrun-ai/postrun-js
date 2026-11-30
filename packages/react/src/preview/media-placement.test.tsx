import type { MediaResource, MediaTarget, TikTokCreatorInfo } from '@postrun/js';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FacebookPostPreview } from './facebook';
import { InstagramPostPreview } from './instagram';
import { LinkedInPostPreview } from './linkedin';
import type { MediaOverlay } from './media-overlay';
import {
  connection,
  overlayBoxes,
  photoSized,
  stubEmblaGlobals,
  videoSized,
} from './test-helpers';
import { TikTokPostPreview } from './tiktok';
import { XPostPreview } from './x';

/**
 * Where the overlay lands for a 2:3 (portrait) photo in every layout. A pin is
 * stored as a fraction of the whole photo, so the overlay box must be the whole
 * photo as each frame crops it: centred, overflowing the frame where it is cut.
 */

const TALL = { width: 1000, height: 1500 };

/** [left, top, width, height] of a 2:3 photo's box, by frame shape, worked out
 * by hand: frame height / photo height in each case. */
const TALL_IN = {
  ownShape: [0, 0, 100, 100],
  '1:1': [0, -25, 100, 150],
  '4:5': [0, -10, 100, 120],
  '3:2': [0, -62.5, 100, 225],
  '4:3': [0, -50, 100, 200],
  '1.91:1': [0, -93.25, 100, 286.5],
  '16:9': [0, -83.333, 100, 266.667],
  '8:9': [0, -16.667, 100, 133.333],
  '9:16': [-9.259, 0, 118.519, 100],
  'mosaic half tile': [0, -26.103, 100, 152.206],
  'mosaic tile': [0, -102.206, 100, 304.412],
} as const;

type Frame = keyof typeof TALL_IN;

const pins: MediaOverlay = () => <span />;

let unstubEmbla: () => void;
beforeAll(() => {
  unstubEmbla = stubEmblaGlobals();
});
afterAll(() => unstubEmbla());

function tallPhotos(target: MediaTarget, count: number): MediaResource[] {
  return Array.from({ length: count }, (_, i) => photoSized(`med_${i + 1}`, target, TALL));
}

function refs(media: MediaResource[]) {
  return media.map((m) => ({ media_id: m.id }));
}

function expectPlacement(card: ReactElement, frames: Frame[]) {
  render(card);
  const boxes = overlayBoxes();
  expect(boxes).toHaveLength(frames.length);
  boxes.forEach((box, i) => {
    const frame = frames[i];
    if (!frame) {
      throw new Error('more boxes than frames');
    }
    const [left, top, width, height] = TALL_IN[frame];
    expect([box.left, box.top, box.width, box.height].map((v) => v.toFixed(2))).toEqual(
      [left, top, width, height].map((v) => v.toFixed(2)),
    );
  });
}

describe('overlay placement of a 2:3 photo', () => {
  it.each([
    [1, ['ownShape']],
    [2, ['8:9', '8:9']],
    [3, ['8:9', '16:9', '16:9']],
    [4, ['16:9', '16:9', '16:9', '16:9']],
  ] as const)('X, %i photos', (count, frames) => {
    const media = tallPhotos('x', count);
    expectPlacement(
      <XPostPreview
        variant={{ platform: 'x', media: refs(media) }}
        connection={connection()}
        media={media}
        mediaOverlay={pins}
      />,
      [...frames],
    );
  });

  it.each([
    [1, ['ownShape']],
    [2, ['mosaic half tile', 'mosaic half tile']],
    [3, ['mosaic half tile', 'mosaic tile', 'mosaic tile']],
    [4, ['mosaic tile', 'mosaic tile', 'mosaic tile', 'mosaic tile']],
    [6, ['mosaic tile', 'mosaic tile', 'mosaic tile', 'mosaic tile']],
  ] as const)('LinkedIn, %i photos', (count, frames) => {
    const media = tallPhotos('linkedin', count);
    expectPlacement(
      <LinkedInPostPreview
        variant={{ platform: 'linkedin', media: refs(media) }}
        connection={connection({ platform: 'linkedin' })}
        media={media}
        mediaOverlay={pins}
      />,
      [...frames],
    );
  });

  it.each([
    ['document page', { document: { title: 'Deck.pdf' } }, '4:3'],
    ['article thumbnail', { article: { source: 'https://acme.com/a' } }, '1.91:1'],
  ] as const)('LinkedIn %s', (_, unit, frame) => {
    const media = tallPhotos('linkedin', 1);
    expectPlacement(
      <LinkedInPostPreview
        variant={{ platform: 'linkedin', media: refs(media), settings: unit }}
        connection={connection({ platform: 'linkedin' })}
        media={media}
        mediaOverlay={pins}
      />,
      [frame],
    );
  });

  it.each([
    [1, ['4:5']],
    [3, ['4:5', '4:5', '4:5']],
  ] as const)('Instagram, %i photos', (count, frames) => {
    const media = tallPhotos('instagram', count);
    expectPlacement(
      <InstagramPostPreview
        variant={{ platform: 'instagram', media: refs(media) }}
        connection={connection({ platform: 'instagram' })}
        media={media}
        mediaOverlay={pins}
      />,
      [...frames],
    );
  });

  it.each([
    [1, ['4:5']],
    [2, ['1:1', '1:1']],
    [3, ['3:2', '1:1', '1:1']],
    [4, ['3:2', '1:1', '1:1', '1:1']],
    [5, ['1:1', '1:1', '1:1', '1:1', '1:1']],
    [7, ['1:1', '1:1', '1:1', '1:1', '1:1']],
  ] as const)('Facebook, %i photos', (count, frames) => {
    const media = tallPhotos('facebook_page', count);
    expectPlacement(
      <FacebookPostPreview
        variant={{ platform: 'facebook_page', media: refs(media) }}
        connection={connection({ platform: 'facebook_page' })}
        media={media}
        mediaOverlay={pins}
      />,
      [...frames],
    );
  });

  const creatorInfo: TikTokCreatorInfo = {
    creator: { nickname: 'Acme', username: 'acme', avatar_url: null },
    privacy_options: ['SELF_ONLY'],
    interaction: { comment: true, duet: true, stitch: true },
    max_video_duration_sec: 600,
  };

  it.each([
    ['one photo', tallPhotos('tiktok', 1), ['9:16']],
    ['a carousel', tallPhotos('tiktok', 2), ['9:16', '9:16']],
    ['a video', [videoSized('vid_1', 'tiktok', TALL)], ['9:16']],
  ] as const)('TikTok, %s', (_, media, frames) => {
    expectPlacement(
      <TikTokPostPreview
        variant={{ platform: 'tiktok', media: refs([...media]) }}
        creatorInfo={creatorInfo}
        media={media}
        mediaOverlay={pins}
      />,
      [...frames],
    );
  });

  it('Instagram Reel', () => {
    const media = [videoSized('vid_1', 'instagram', TALL)];
    expectPlacement(
      <InstagramPostPreview
        variant={{ platform: 'instagram', media: refs(media) }}
        connection={connection({ platform: 'instagram' })}
        media={media}
        mediaOverlay={pins}
      />,
      ['9:16'],
    );
  });

  it('Facebook Reel', () => {
    const media = [videoSized('vid_1', 'facebook_page', TALL)];
    expectPlacement(
      <FacebookPostPreview
        variant={{ platform: 'facebook_page', media: refs(media) }}
        connection={connection({ platform: 'facebook_page' })}
        media={media}
        mediaOverlay={pins}
      />,
      ['9:16'],
    );
  });
});
