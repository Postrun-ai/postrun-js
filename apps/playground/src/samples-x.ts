import type { MediaResource, XPostVariant } from '@postrun/js';
import type { PreviewConnection, XPreviewQuotedTweet } from '@preview/types';

import { conn, processingAsset, readyImage, readyVideoAsset } from './samples-media';

/** X preview fixtures — shaped exactly like our Post object (XPostVariant). */

export const connection: PreviewConnection = conn({ platform: 'x' });

const CONN = 'conn_x0000000000000000000';

function v(overrides: Partial<XPostVariant>): XPostVariant {
  return {
    platform: 'x',
    connection_id: CONN,
    body: '',
    media: [],
    settings: {},
    ...overrides,
  };
}

export interface XSample {
  id: string;
  label: string;
  variant: XPostVariant;
  /** Uploaded assets the compose variant resolves its ids against. */
  media: MediaResource[];
  quotedTweet?: XPreviewQuotedTweet;
  replyToHandle?: string;
}

const PHOTOS = [
  'photo-1469474968028-56623f02e42e',
  'photo-1501785888041-af3ef285b470',
  'photo-1470071459604-3b5ec3a7fe05',
  'photo-1444703686981-a3abbc4d4fe3',
] as const;

/** `count` distinct media ids, cycling the four sample photos. */
const photos = (count: number) =>
  Array.from({ length: count }, (_, i) => [`med_x${i + 1}`, PHOTOS[i % PHOTOS.length]!] as const);

export const X_SAMPLES: XSample[] = [
  {
    id: 'text',
    label: 'Text',
    variant: v({
      body: 'Shipped the preview SDK today. Matching the real platform pixel-for-pixel beats a mock every time. More soon → https://postrun.ai #buildinpublic @acmestudio',
    }),
    media: [],
  },
  {
    id: 'image',
    label: 'Image',
    variant: v({
      body: 'Golden hour from the offsite 🌅',
      media: [{ media_id: 'med_x1' }],
    }),
    media: [
      readyImage('med_x1', 'photo-1469474968028-56623f02e42e', 'Mountain vista'),
    ],
  },
  ...[2, 3, 4, 5, 20].map((count) => ({
    id: `grid_${count}`,
    label: `${count} photos`,
    variant: v({
      body: `${count} frames from the offsite. Fresh #oatlatte. & <b>no HTML</b>`,
      media: photos(count).map(([media_id]) => ({ media_id })),
    }),
    media: photos(count).map(([id, photo]) => readyImage(id, photo)),
  })),
  {
    id: 'video',
    label: 'Video',
    variant: v({ body: 'Behind the scenes 🎬', media: [{ media_id: 'med_xv' }] }),
    media: [readyVideoAsset('med_xv')],
  },
  {
    id: 'processing',
    label: 'Processing',
    variant: v({
      body: 'Uploading the keynote clip…',
      media: [{ media_id: 'med_x1' }],
    }),
    // Attached but still transcoding → the honest processing tile.
    media: [processingAsset('med_x1')],
  },
  {
    id: 'poll',
    label: 'Poll',
    variant: v({
      body: 'Hot take season — settle it for me:',
      settings: {
        poll: {
          options: ['Tabs', 'Spaces', 'Prettier decides'],
          duration_minutes: 1440,
        },
      },
    }),
    media: [],
  },
  {
    id: 'quote',
    label: 'Quote',
    variant: v({
      body: 'This is exactly right 👇',
      settings: { quote_tweet_id: '1700000000000000000' },
    }),
    media: [],
    quotedTweet: {
      name: 'Jane Dev',
      username: 'janedev',
      avatar_url: null,
      body: 'The best preview is the one that looks identical to the real thing.',
    },
  },
  {
    id: 'reply',
    label: 'Reply',
    variant: v({
      body: 'Totally agree — and the consent gate matters even more for compliance.',
      settings: { reply: { in_reply_to_tweet_id: '1700000000000000001' } },
    }),
    media: [],
    replyToHandle: 'janedev',
  },
  {
    id: 'empty',
    label: 'Empty',
    variant: v({ body: '' }),
    media: [],
  },
];
