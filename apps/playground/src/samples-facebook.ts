import type { MediaResource } from '@postrun/js';
import type { FacebookLinkPreview, FacebookPreviewVariant } from '@preview/facebook';
import type { PreviewConnection, ReadyMedia } from '@preview/types';

import { conn, processingAsset, readyImage, readyVideoAsset } from './samples-media';

/** Facebook Page fixtures matching the Paper row "2 · Facebook": real SDK
 * variants and `MediaResource`s, so the playground runs the real resolver. */

const photoUrl = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/${id}?w=${width}&h=${height}&fit=crop`;
const VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

export const connection: PreviewConnection = conn({
  platform: 'facebook_page',
  external_account_name: 'Ember Coffee',
  username: 'embercoffee',
  avatar_url: photoUrl('photo-1509042239860-f550ce710b93', 120, 120),
});

/** `base` with its Facebook rendition at `url`, `width` × `height`. */
function forFacebook(base: MediaResource, url: string, width: number, height: number): MediaResource {
  return {
    ...base,
    per_platform: {
      facebook_page: { status: 'ready', url, width, height, bytes: 1, warnings: [], errors: [] },
    },
  };
}

const PHOTO_IDS = [
  'photo-1495474472287-4d71bcdd2085',
  'photo-1501339847302-ac426a4a7cbb',
  'photo-1511920170033-f8396924c348',
  'photo-1442512595331-e89e73853f31',
  'photo-1554118811-1e0d58224f24',
  'photo-1497935586351-b67a49e012bf',
  'photo-1461023058943-07fcbe16d735',
  'photo-1453614512568-c4024d13c247',
];

function photos(count: number): MediaResource[] {
  return PHOTO_IDS.slice(0, count).map((id, index) => readyImage(`med_fb_${index + 1}`, id));
}

const tallPhoto = forFacebook(
  readyImage('med_fb_tall', PHOTO_IDS[0] ?? ''),
  photoUrl('photo-1447933601403-0c6688de566e', 1080, 1350),
  1080,
  1350,
);
const landscapeVideo = forFacebook(readyVideoAsset('med_fb_video'), VIDEO, 1920, 1080);
const verticalVideo = forFacebook(readyVideoAsset('med_fb_reel'), VIDEO, 1080, 1920);

export const LINK_IMAGE: ReadyMedia = {
  id: 'og_menu',
  kind: 'image',
  state: 'ready',
  src: photoUrl('photo-1521017432531-fbd92d768814', 1200, 628),
  width: 1200,
  height: 628,
};

export const LINK_PREVIEW: FacebookLinkPreview = {
  title: 'Winter menu: oat lattes and pour-over',
  description: 'Slow coffee, roasted in town.',
  image: LINK_IMAGE,
};

export interface FbSample {
  id: string;
  label: string;
  variant: FacebookPreviewVariant;
  media: MediaResource[];
}

function sample(
  id: string,
  label: string,
  body: string,
  media: MediaResource[],
  settings?: FacebookPreviewVariant['settings'],
): FbSample {
  return {
    id,
    label,
    variant: {
      platform: 'facebook_page',
      body,
      media: media.map((asset) => ({ media_id: asset.id })),
      settings,
    },
    media,
  };
}

export const FB_SAMPLES: FbSample[] = [
  sample(
    'photo',
    'Photo',
    'Two portafilters, one slow morning. Our winter blend is on the bar from today. #embercoffee #slowcoffee',
    [tallPhoto],
  ),
  sample('two', '2 photos', 'Hot by the window or iced to go. Your call this week. #embercoffee #icedlatte', photos(2)),
  sample('three', '3 photos', 'Morning light, a fresh pour-over and the counter all set. Doors open at 7. #embercoffee', photos(3)),
  sample(
    'four',
    '4 photos',
    'Our first week in the new shop, in four photos. Thank you to everyone who came by, queued in the rain and told us which bun to bake next. We read every note on the board, and the cardamom bun won by a mile. It is on the counter from Monday.',
    photos(4),
  ),
  sample(
    'many',
    '5+ photos',
    'Saturday at Ember, from the first pour to the last cheers. #embercoffee #weekend',
    photos(8),
  ),
  sample('video', 'Video', 'Watch Sam dial in the winter blend, start to finish. #embercoffee #baristalife', [landscapeVideo]),
  sample('reel', 'Reel', 'Latte art, one slow pour at a time. #embercoffee #latteart', [verticalVideo], {
    video_format: 'reel',
  }),
  sample(
    'link',
    'Link card',
    'Our winter menu is up: oat lattes, pour-over flights and a new cardamom bun. See it all at embercoffee.com/menu',
    [],
    { link: 'https://embercoffee.com/menu' },
  ),
  sample('processing', 'Processing', 'New photos from the roastery, still uploading.', [processingAsset('med_fb_wip')]),
  sample('empty', 'Empty', '', []),
];
