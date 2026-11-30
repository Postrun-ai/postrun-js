import type { InstagramPostVariant, MediaResource } from '@postrun/js';
import type { PreviewConnection } from '@preview/types';

import { conn, processingAsset, readyImage, readyImageSized, readyVideoAsset } from './samples-media';

/** Instagram preview fixtures — shaped exactly like our Post object. The post
 * shape (feed image / carousel / reel) is server-derived from the media, so the
 * fixtures only attach media + native settings. */

export const connection: PreviewConnection = conn({ platform: 'instagram' });

const CONN = 'conn_ig000000000000000000';

function v(overrides: Partial<InstagramPostVariant>): InstagramPostVariant {
  return {
    platform: 'instagram',
    connection_id: CONN,
    body: '',
    media: [],
    settings: {},
    ...overrides,
  };
}

export interface IgSample {
  id: string;
  label: string;
  variant: InstagramPostVariant;
  media: MediaResource[];
}

export const IG_SAMPLES: IgSample[] = [
  {
    id: 'image',
    label: 'Image',
    variant: v({
      body: 'Golden hour from the offsite 🌅 Three days in the mountains to plan the year. We hiked, we sketched, we argued about fonts. Thank you to everyone who made it happen. #design #team @acmestudio',
      media: [{ media_id: 'med_i1' }],
      settings: { collaborators: ['janedev'] },
    }),
    media: [readyImage('med_i1', 'photo-1469474968028-56623f02e42e', 'Mountain vista')],
  },
  {
    id: 'carousel',
    label: 'Carousel',
    variant: v({
      body: 'Three frames from the trip — swipe → 📸 #travel #photography',
      media: [{ media_id: 'med_i1' }, { media_id: 'med_i2' }, { media_id: 'med_i3' }],
    }),
    media: [
      readyImage('med_i1', 'photo-1469474968028-56623f02e42e'),
      readyImage('med_i2', 'photo-1501785888041-af3ef285b470'),
      readyImage('med_i3', 'photo-1470071459604-3b5ec3a7fe05'),
    ],
  },
  {
    id: 'portrait',
    label: 'Portrait carousel (2:3 first)',
    variant: v({
      body: 'Cropped as it will publish: the first photo sets a 4:5 frame for every slide.',
      media: [{ media_id: 'med_p1' }, { media_id: 'med_p2' }, { media_id: 'med_p3' }],
    }),
    media: [
      readyImageSized('med_p1', 'photo-1469474968028-56623f02e42e', { width: 1000, height: 1500 }),
      readyImageSized('med_p2', 'photo-1501785888041-af3ef285b470', { width: 1600, height: 900 }),
      readyImageSized('med_p3', 'photo-1470071459604-3b5ec3a7fe05', { width: 1080, height: 1080 }),
    ],
  },
  {
    id: 'landscape',
    label: 'Landscape (16:9)',
    variant: v({ body: 'A wide one.', media: [{ media_id: 'med_w1' }] }),
    media: [
      readyImageSized('med_w1', 'photo-1501785888041-af3ef285b470', { width: 1600, height: 900 }),
    ],
  },
  {
    id: 'reel',
    label: 'Reel',
    variant: v({
      body: 'Behind the scenes of our spring shoot 🌸 Six looks, one rooftop, zero rain. The crew set up before sunrise. Full lookbook drops Friday. #bts #reels',
      media: [{ media_id: 'med_v1' }],
      settings: {
        audio_name: 'Original audio · acmestudio',
        share_to_feed: true,
      },
    }),
    media: [readyVideoAsset('med_v1')],
  },
  {
    id: 'processing',
    label: 'Processing',
    variant: v({
      body: 'Fresh from the shoot — processing now.',
      media: [{ media_id: 'med_i1' }],
    }),
    media: [processingAsset('med_i1')],
  },
  {
    id: 'empty',
    label: 'Empty',
    variant: v({ media: [] }),
    media: [],
  },
];
