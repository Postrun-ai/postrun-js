import type { MediaResource, PostType, YouTubePostVariant } from '@postrun/js';
import type { PreviewConnection } from '@preview/types';

const VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const THUMBNAIL =
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1280&h=720&fit=crop';

function asset(
  id: string,
  kind: 'video' | 'image',
  url: string | null,
  size: { width: number; height: number },
): MediaResource {
  return {
    id,
    object: 'media',
    profile_id: 'prof_demo',
    kind,
    content_type: kind === 'video' ? 'video/mp4' : 'image/jpeg',
    status: url ? 'ready' : 'processing',
    progress: url ? { stage: 'done', percent: 100 } : { stage: 'transcoding', percent: 45 },
    raw: false,
    error: null,
    source: {
      format: kind === 'video' ? 'video/mp4' : 'image/jpeg',
      bytes: 1,
      ...size,
      duration_ms: kind === 'video' ? 6000 : null,
    },
    alt_text: null,
    per_platform: url
      ? {
          youtube: { status: 'ready', url, ...size, bytes: 1, warnings: [], errors: [] },
        }
      : {},
    external_id: null,
    metadata: {},
    created_at: '2026-12-21T00:00:00Z',
    updated_at: '2026-12-21T00:00:00Z',
  };
}

export const channel: PreviewConnection = {
  platform: 'youtube',
  username: 'acmestudio',
  avatar_url:
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&h=200&fit=crop',
  external_account_name: 'Acme Studio',
};

export const MEDIA: readonly MediaResource[] = [
  asset('med_video', 'video', VIDEO, { width: 1280, height: 720 }),
  asset('med_thumb', 'image', THUMBNAIL, { width: 1280, height: 720 }),
  asset('med_processing', 'video', null, { width: 1920, height: 1080 }),
];

const LONG_DESCRIPTION = `Everything we shipped this week, in one place: the new composer, faster uploads, scheduled posts, and the preview you're looking at right now. Here's the full tour, start to finish.

Chapters
00:00 Intro
01:10 The new composer
03:40 What's next

Docs: https://acme.studio/docs #launch #buildinpublic`;

export interface YouTubeSample {
  id: string;
  label: string;
  variant: YouTubePostVariant;
  postType: PostType;
}

function sample(
  id: string,
  label: string,
  postType: PostType,
  settings: YouTubePostVariant['settings'],
  over: Partial<YouTubePostVariant> = {},
): YouTubeSample {
  return {
    id,
    label,
    postType,
    variant: {
      platform: 'youtube',
      connection_id: 'conn_demo',
      body: LONG_DESCRIPTION,
      media: [{ media_id: 'med_video' }],
      settings,
      ...over,
    },
  };
}

export const YT_SAMPLES: readonly YouTubeSample[] = [
  sample('thumb', 'Thumbnail · Unlisted · long title', 'video', {
    title:
      'Launch day: everything we shipped this week, from the new composer to faster uploads and more',
    privacy_status: 'unlisted',
    thumbnail_media_id: 'med_thumb',
  }),
  sample(
    'frame',
    'Video frame · Public · short description',
    'video',
    { title: 'Launch day: everything we shipped', privacy_status: 'public' },
    { body: 'Everything we shipped this week.' },
  ),
  sample(
    'labels',
    'Private · altered · made for kids',
    'video',
    {
      title: 'Launch day: everything we shipped',
      privacy_status: 'private',
      contains_synthetic_media: true,
      self_declared_made_for_kids: true,
    },
    { body: 'Everything we shipped this week.' },
  ),
  sample('empty', 'No video · no title', 'video', {}, { body: '', media: [] }),
  sample(
    'processing-thumb',
    'Processing · thumbnail set',
    'video',
    { title: 'Launch day: everything we shipped', thumbnail_media_id: 'med_thumb' },
    { media: [{ media_id: 'med_processing' }] },
  ),
  sample(
    'processing',
    'Processing · no thumbnail',
    'video',
    { title: 'Launch day: everything we shipped' },
    { body: '', media: [{ media_id: 'med_processing' }] },
  ),
  sample('short', 'Short · long title', 'short', {
    title: 'Launch day: everything we shipped this week, in eight seconds flat #shorts',
    privacy_status: 'unlisted',
    contains_synthetic_media: true,
  }),
  sample('short-empty', 'Short · no video · no title', 'short', {}, { body: '', media: [] }),
  sample(
    'short-processing',
    'Short · processing',
    'short',
    { title: 'Launch day in eight seconds' },
    { media: [{ media_id: 'med_processing' }] },
  ),
];
