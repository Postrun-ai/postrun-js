import { describe, expect, it } from 'vitest';

import type { Post } from './client/types.gen';
import {
  addYouTubeTags,
  defaultYouTubeOptions,
  youtubeMissingFields,
  youtubeOptionsFromSettings,
  youtubeOptionsReady,
  youtubeSettings,
} from './youtube-options';

type YouTubeReadSettings = Extract<
  Post['variants'][number],
  { platform: 'youtube' }
>['settings'];

const complete = {
  title: 'Launch day',
  privacy_status: 'unlisted',
  self_declared_made_for_kids: false,
} as const;

describe('required fields', () => {
  it('starts with nothing chosen, so title, visibility and audience are all missing', () => {
    expect(youtubeMissingFields(defaultYouTubeOptions()).map((m) => m.field)).toEqual([
      'title',
      'privacy_status',
      'self_declared_made_for_kids',
    ]);
    expect(youtubeOptionsReady(defaultYouTubeOptions())).toBe(false);
  });

  it('treats a whitespace-only title as missing, like the API', () => {
    expect(
      youtubeMissingFields({ ...complete, title: '   ' }).map((m) => m.field),
    ).toEqual(['title']);
  });

  it('counts "not made for kids" as an answer', () => {
    expect(youtubeOptionsReady(complete)).toBe(true);
  });

  it('gives every missing field a hint to show the user', () => {
    for (const missing of youtubeMissingFields({})) {
      expect(missing.hint.length).toBeGreaterThan(0);
    }
  });
});

describe('youtubeSettings', () => {
  it('sends the title exactly as typed', () => {
    expect(youtubeSettings({ ...complete, title: '  Launch day!  ' }).title).toBe(
      '  Launch day!  ',
    );
  });

  it('defaults nothing the user did not choose', () => {
    expect(youtubeSettings({ title: 'Launch day' })).toEqual({ title: 'Launch day' });
  });

  it('omits an empty tag list', () => {
    expect(youtubeSettings({ ...complete, tags: [] })).not.toHaveProperty('tags');
    expect(youtubeSettings({ ...complete, tags: ['launch'] }).tags).toEqual(['launch']);
  });
});

describe('youtubeOptionsFromSettings', () => {
  it('round-trips a saved post, keeping settings the composer does not show', () => {
    const saved: YouTubeReadSettings = {
      ...complete,
      contains_synthetic_media: true,
      tags: ['launch', 'behind the scenes'],
      thumbnail_media_id: 'med_01jx0000000000000000000000',
      notify_subscribers: false,
      embeddable: false,
      license: 'creativeCommon',
      category_id: '22',
      default_language: 'pt-BR',
      recording_date: '2026-12-01T10:00:00Z',
      public_stats_viewable: false,
    };

    expect(youtubeSettings(youtubeOptionsFromSettings(saved))).toEqual(saved);
  });

  it('leaves an unanswered audience unanswered', () => {
    expect(
      youtubeOptionsFromSettings({ title: 'Draft' }).self_declared_made_for_kids,
    ).toBeUndefined();
  });
});

describe('addYouTubeTags', () => {
  it('adds each comma-separated tag, trimmed', () => {
    expect(addYouTubeTags([], ' launch , behind the scenes,')).toEqual([
      'launch',
      'behind the scenes',
    ]);
  });

  it('skips blanks and tags already added', () => {
    expect(addYouTubeTags(['launch'], 'launch, ,new')).toEqual(['launch', 'new']);
  });
});
