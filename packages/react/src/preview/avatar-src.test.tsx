import type { TikTokCreatorInfo } from '@postrun/js';
import { fireEvent, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterAll, beforeAll, expect, test } from 'vitest';

import {
  FacebookPostPreview,
  InstagramPostPreview,
  LinkedInPostPreview,
  TikTokPostPreview,
  XPostPreview,
  YouTubePostPreview,
} from '../index';
import {
  connection,
  previewBody,
  readyVideo,
  stubEmblaGlobals,
} from './test-helpers';

let restore: () => void;
beforeAll(() => {
  restore = stubEmblaGlobals();
});
afterAll(() => restore());

const FIRST = 'https://cdn.test/refused.png';
const NEXT = 'https://cdn.test/works.png';

const post = { connection_id: 'c1', body: 'Hello', media: [], settings: {} };
const video = { ...post, media: [{ media_id: 'v' }] };
const creator = (avatar_url: string): TikTokCreatorInfo => ({
  creator: { nickname: 'Acme', username: 'acme', avatar_url },
  privacy_options: ['SELF_ONLY'],
  interaction: { comment: true, duet: true, stitch: true },
  max_video_duration_sec: 600,
});

const previews: [string, (avatar_url: string) => ReactElement][] = [
  [
    'X',
    (avatar_url) => (
      <XPostPreview
        variant={{ ...post, platform: 'x' }}
        connection={connection({ avatar_url })}
      />
    ),
  ],
  [
    'LinkedIn',
    (avatar_url) => (
      <LinkedInPostPreview
        variant={{ ...post, platform: 'linkedin' }}
        connection={connection({ avatar_url })}
      />
    ),
  ],
  [
    'Instagram',
    (avatar_url) => (
      <InstagramPostPreview
        variant={{ ...post, platform: 'instagram' }}
        connection={connection({ avatar_url })}
      />
    ),
  ],
  [
    'Facebook',
    (avatar_url) => (
      <FacebookPostPreview
        variant={{ ...post, platform: 'facebook_page' }}
        connection={connection({ avatar_url })}
      />
    ),
  ],
  [
    'TikTok',
    (avatar_url) => (
      <TikTokPostPreview
        variant={{ ...video, platform: 'tiktok' }}
        creatorInfo={creator(avatar_url)}
        media={[readyVideo('v', 'tiktok')]}
      />
    ),
  ],
  [
    'YouTube Short',
    (avatar_url) => (
      <YouTubePostPreview
        variant={{ ...video, platform: 'youtube', settings: { title: 'Hi' } }}
        connection={connection({ avatar_url })}
        media={[readyVideo('v', 'youtube')]}
        postType="short"
      />
    ),
  ],
];

const pictures = (src: string) =>
  [...previewBody().querySelectorAll('img')].filter(
    (img) => img.getAttribute('src') === src,
  );

test.each(previews)(
  '%s: a profile picture that fails to load gives way to the placeholder, and a new one is tried',
  (_network, preview) => {
    const { rerender } = render(preview(FIRST));
    const shown = pictures(FIRST).length;
    expect(shown).toBeGreaterThan(0);

    for (const img of pictures(FIRST)) fireEvent.error(img);
    expect(pictures(FIRST)).toEqual([]);

    rerender(preview(NEXT));
    expect(pictures(NEXT)).toHaveLength(shown);
  },
);
