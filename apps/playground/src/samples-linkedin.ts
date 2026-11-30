import type { LinkedInPostVariant, MediaResource } from '@postrun/js';
import type { PreviewConnection } from '@preview/types';

import {
  conn,
  processingAsset,
  readyImage,
  readyImageSized,
  readyVideoAsset,
} from './samples-media';

/** LinkedIn preview fixtures, shaped exactly like our Post object
 * (LinkedInPostVariant). The content shape is server-derived from the media + the
 * article/poll/document sub-object, so the fixtures only attach those + media. */

export const connection: PreviewConnection = conn({
  platform: 'linkedin',
  external_account_name: 'Acme Studio',
});
export const HEADLINE = 'Design & engineering for ambitious teams';

const CONN = 'conn_li000000000000000000';

function v(overrides: Partial<LinkedInPostVariant>): LinkedInPostVariant {
  return {
    platform: 'linkedin',
    connection_id: CONN,
    body: '',
    media: [],
    settings: { visibility: 'PUBLIC' },
    ...overrides,
  };
}

export interface LiSample {
  id: string;
  label: string;
  variant: LinkedInPostVariant;
  media: MediaResource[];
}

/** Landscape, so LinkedIn puts the first photo on top of the others. */
const LANDSCAPE = { width: 1600, height: 1067 };

const MORE_PHOTOS = [
  ['med_i1', 'photo-1469474968028-56623f02e42e'],
  ['med_i2', 'photo-1501785888041-af3ef285b470'],
  ['med_i3', 'photo-1470071459604-3b5ec3a7fe05'],
  ['med_i4', 'photo-1444703686981-a3abbc4d4fe3'],
  ['med_i5', 'photo-1506744038136-46273834b3fb'],
  ['med_i6', 'photo-1472214103451-9374bd1c798e'],
] as const;

export const LI_SAMPLES: LiSample[] = [
  {
    id: 'article',
    label: 'Article',
    variant: v({
      body: 'Wrote up everything we learned shipping our preview SDK. The "match the real platform" rule changed how we build. We stopped reviewing mockups. We started comparing screenshots side by side. Every gap became a ticket. #engineering #design 👇',
      media: [{ media_id: 'med_li_thumb' }],
      settings: {
        visibility: 'PUBLIC',
        article: {
          source: 'https://www.acme.com/blog/social-preview-playbook',
          title: 'The social preview playbook: match the platform, not the mock',
          description:
            'Lessons from building pixel-faithful, compliant post previews.',
        },
      },
    }),
    media: [readyImage('med_li_thumb', 'photo-1467232004584-a241de8bcf5d')],
  },
  {
    id: 'poll',
    label: 'Poll',
    variant: v({
      body: 'Settling a team debate — when do you actually like to ship?',
      settings: {
        visibility: 'PUBLIC',
        poll: {
          question: 'Best day to deploy to production?',
          options: ['Monday', 'Wednesday', 'Friday', 'Never on Friday'],
          duration: 'SEVEN_DAYS',
        },
      },
    }),
    media: [],
  },
  {
    id: 'multi_image',
    label: 'Multi-image',
    variant: v({
      body: 'A few frames from the offsite. #team #design',
      media: [
        { media_id: 'med_i1' },
        { media_id: 'med_i2' },
        { media_id: 'med_i3' },
        { media_id: 'med_i4' },
      ],
    }),
    media: [
      readyImage('med_i1', 'photo-1469474968028-56623f02e42e'),
      readyImage('med_i2', 'photo-1501785888041-af3ef285b470'),
      readyImage('med_i3', 'photo-1470071459604-3b5ec3a7fe05'),
      readyImage('med_i4', 'photo-1444703686981-a3abbc4d4fe3'),
    ],
  },
  {
    id: 'more_images',
    label: '6 images (+N)',
    variant: v({
      body: 'The whole offsite, see https://acme.com/offsite. #team',
      media: MORE_PHOTOS.map(([media_id]) => ({ media_id })),
    }),
    media: MORE_PHOTOS.map(([id, photo]) => readyImageSized(id, photo, LANDSCAPE)),
  },
  {
    id: 'single_image',
    label: 'Single image',
    variant: v({ body: 'One frame.', media: [{ media_id: 'med_i1' }] }),
    media: [readyImage('med_i1', 'photo-1469474968028-56623f02e42e')],
  },
  {
    id: 'document',
    label: 'Document',
    variant: v({
      body: 'Our Q3 deck.',
      media: [{ media_id: 'med_i2' }],
      settings: { visibility: 'PUBLIC', document: { title: 'Q3 Deck.pdf' } },
    }),
    media: [readyImage('med_i2', 'photo-1501785888041-af3ef285b470')],
  },
  {
    id: 'video',
    label: 'Video',
    variant: v({ body: 'Behind the scenes.', media: [{ media_id: 'med_lv' }] }),
    media: [readyVideoAsset('med_lv')],
  },
  {
    id: 'processing',
    label: 'Processing',
    variant: v({
      body: 'New case study — the hero shot is still rendering.',
      media: [{ media_id: 'med_i1' }],
    }),
    media: [processingAsset('med_i1')],
  },
  {
    id: 'empty',
    label: 'Empty',
    variant: v({ body: '' }),
    media: [],
  },
];
