import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  type AnalyticsPlatform,
  accountMetricNote,
  accountMetricRows,
  accountMetricSkeleton,
  accountTrend,
  formatMetric,
  hasAnalytics,
  hasPostAnalytics,
  postMetricRows,
  postMetricSections,
  postMetricSkeleton,
} from './analytics';
import type {
  FacebookPageDay,
  FacebookPostMetrics,
  InstagramPostMetrics,
  PostPlatform,
  PostVariantStatus,
  TikTokAccountDay,
  TikTokPostMetrics,
  YouTubeAccountDay,
  YouTubeAccountMetrics,
  YouTubePostMetrics,
} from './client/types.gen';

const TIKTOK_POST: TikTokPostMetrics = {
  platform: 'tiktok',
  impression_sources: null,
  audience_countries: null,
  audience_types: null,
  video_view_retention: null,
  video_views: 1231,
  reach: 154,
  likes: 10,
  comments: 2,
  shares: 0,
  favorites: 3,
  average_time_watched: 4.118,
  total_time_watched: 695.942,
  full_video_watched_rate: 0.0237,
  new_followers: 1,
  profile_views: null,
};

const INSTAGRAM_REEL: InstagramPostMetrics = {
  platform: 'instagram',
  views: 5400,
  reach: 3100,
  likes: 220,
  comments: 14,
  shares: 31,
  saved: 45,
  reposts: 6,
  total_interactions: 316,
  follows: null,
  profile_visits: null,
  profile_activity: null,
  ig_reels_avg_watch_time: 6120,
  ig_reels_video_view_total_time: 33_048_000,
  reels_skip_rate: 41.2,
};

const FACEBOOK_POST: FacebookPostMetrics = {
  platform: 'facebook_page',
  post_media_view: 2300,
  post_total_media_view_unique: 1800,
  post_reactions_by_type_total: { like: 40, love: 6 },
  post_clicks: 95,
  post_clicks_by_type: { 'other clicks': 35, 'link clicks': 60 },
  comments: 7,
  shares: 3,
  blue_reels_play_count: null,
  fb_reels_total_plays: null,
  fb_reels_replay_count: null,
  post_video_avg_time_watched: null,
  post_video_view_time: null,
  post_video_followers: null,
  post_video_likes_by_reaction_type: null,
};

const YOUTUBE_VIDEO: YouTubePostMetrics = {
  platform: 'youtube',
  audience_ages: null,
  audience_genders: null,
  views_by_country: null,
  video_view_retention: null,
  statistics: { view_count: 6100, like_count: 315, comment_count: 23 },
  analytics: {
    views: 5200,
    engaged_views: 4100,
    estimated_minutes_watched: 830,
    average_view_duration: 9,
    average_view_percentage: 64.2,
    likes: 310,
    dislikes: 4,
    comments: 22,
    shares: 17,
    subscribers_gained: 12,
    subscribers_lost: 1,
    videos_added_to_playlists: 6,
  },
};

const labels = (rows: ReadonlyArray<{ label: string }>) =>
  rows.map((row) => row.label);

describe('postMetricSections', () => {
  it('gives a TikTok post one untitled section with TikTok’s delay, views, reach and likes first', () => {
    const [section, ...rest] = postMetricSections(TIKTOK_POST, 'video');

    expect(rest).toEqual([]);
    expect(section).toMatchObject({
      title: null,
      note: 'TikTok updates these numbers 24–48 hours after the activity.',
    });
    expect(labels(section?.headline ?? [])).toEqual([
      'Views',
      'Reach',
      'Likes',
    ]);
    expect([...(section?.headline ?? []), ...(section?.rows ?? [])]).toEqual(
      postMetricRows(TIKTOK_POST, 'video'),
    );
  });

  it('leads a Facebook post with views, viewers and clicks, never a breakdown', () => {
    const [section] = postMetricSections(FACEBOOK_POST, 'text');

    expect(labels(section?.headline ?? [])).toEqual([
      'Views',
      'Viewers',
      'Clicks',
    ]);
  });

  it('splits a YouTube video into its live counts and its YouTube Analytics totals', () => {
    const [live, analytics] = postMetricSections(YOUTUBE_VIDEO, 'video');

    expect(live?.title).toBe('Live counts');
    expect(live?.rows).toEqual([]);
    expect(live?.headline).toEqual([
      { key: 'view_count', label: 'Views', format: 'count', value: 6100 },
      { key: 'like_count', label: 'Likes', format: 'count', value: 315 },
      { key: 'comment_count', label: 'Comments', format: 'count', value: 23 },
    ]);
    expect(analytics?.title).toBe('YouTube Analytics');
    expect(analytics?.headline).toEqual([]);
    expect(analytics?.note).toMatch(/48–72 hours behind the live counts/);
    expect(labels(analytics?.rows ?? [])).toEqual([
      'Views',
      'Engaged views',
      'Watch time',
      'Avg. view duration',
      'Avg. % viewed',
      'Shares',
      'Dislikes',
      'Subscribers gained',
      'Subscribers lost',
      'Added to playlists',
    ]);
    expect(
      analytics?.rows?.map((row) => formatMetric(row.value, row.format)),
    ).toEqual([
      '5.2K',
      '4.1K',
      '13.8h',
      '9s',
      '64.2%',
      '17',
      '4',
      '12',
      '1',
      '6',
    ]);
  });

  it('says when the Analytics totals of a video arrive while they are null', () => {
    const [live, analytics] = postMetricSections(
      { ...YOUTUBE_VIDEO, analytics: null },
      'short',
    );

    expect(live?.headline).toHaveLength(3);
    expect(analytics).toEqual({
      key: 'analytics',
      title: 'YouTube Analytics',
      note: 'Watch time, engaged views and more arrive 48–72 hours after the end of the day the video went live.',
      headline: [],
      rows: null,
    });
  });
});

describe('postMetricSkeleton', () => {
  const strip = (sections: ReturnType<typeof postMetricSections>) =>
    sections.map((section) => ({
      ...section,
      headline: section.headline.map((row) => ({ ...row, value: null })),
      rows: section.rows?.map((row) => ({ ...row, value: null })) ?? null,
    }));

  it.each([
    ['tiktok', TIKTOK_POST, 'video'],
    ['instagram', INSTAGRAM_REEL, 'reel'],
    ['instagram', INSTAGRAM_REEL, 'carousel'],
    ['facebook_page', FACEBOOK_POST, 'text'],
    ['facebook_page', FACEBOOK_POST, 'reel'],
    ['youtube', YOUTUBE_VIDEO, 'video'],
  ] as const)(
    'draws a %s %s post as its loaded sections, without values',
    (platform, metrics, postType) => {
      expect(postMetricSkeleton(platform, postType)).toEqual(
        strip(postMetricSections(metrics, postType)),
      );
    },
  );
});

describe('postMetricRows', () => {
  it('lists a TikTok post’s metrics with their raw values', () => {
    const rows = postMetricRows(TIKTOK_POST, 'video');

    expect(labels(rows)).toEqual([
      'Views',
      'Reach',
      'Likes',
      'Comments',
      'Shares',
      'Saves',
      'Avg. watch time',
      'Completion',
      'New followers',
      'Profile views',
    ]);
    expect(rows[6]).toEqual({
      key: 'average_time_watched',
      label: 'Avg. watch time',
      format: 'seconds',
      value: 4.118,
    });
  });

  it('gives an Instagram reel the reel metrics, not the feed-only ones', () => {
    const rows = postMetricRows(INSTAGRAM_REEL, 'reel');

    expect(labels(rows)).toEqual([
      'Views',
      'Reach',
      'Likes',
      'Comments',
      'Shares',
      'Saves',
      'Reposts',
      'Interactions',
      'Avg. watch time',
      'Watch time',
      'Skip rate',
    ]);
    expect(rows.find((row) => row.key === 'reels_skip_rate')).toMatchObject({
      format: 'percent',
      value: 41.2,
    });
  });

  it.each(['single_image', 'carousel'] as const)(
    'gives an Instagram %s post the feed metrics, not the reel ones',
    (postType) => {
      expect(labels(postMetricRows(INSTAGRAM_REEL, postType))).toEqual([
        'Views',
        'Reach',
        'Likes',
        'Comments',
        'Shares',
        'Saves',
        'Reposts',
        'Interactions',
        'Follows',
        'Profile visits',
        'Profile activity',
      ]);
    },
  );

  it.each(['text', 'single_image', 'multi_image'] as const)(
    'gives a Facebook %s post the post metrics, breakdowns included',
    (postType) => {
      const rows = postMetricRows(FACEBOOK_POST, postType);

      expect(labels(rows)).toEqual([
        'Views',
        'Viewers',
        'Clicks',
        'Comments',
        'Shares',
        'Reactions',
        'Clicks by type',
      ]);
      expect(rows[5]).toMatchObject({
        value: { like: 40, love: 6 },
        breakdown: true,
      });
    },
  );

  it('gives a Facebook reel the reel metrics', () => {
    expect(labels(postMetricRows(FACEBOOK_POST, 'reel'))).toEqual([
      'Plays',
      'Avg. watch time',
      'New followers',
      'Total plays',
      'Replays',
      'Watch time',
      'Reactions',
    ]);
  });
});

describe('formatMetric', () => {
  it('shows a metric the platform did not report as "—", never 0', () => {
    for (const format of [
      'count',
      'seconds',
      'milliseconds',
      'minutes',
      'ratio',
      'percent',
    ] as const) {
      expect(formatMetric(null, format)).toBe('—');
    }
  });

  it('keeps a real zero', () => {
    expect(formatMetric(0)).toBe('0');
    expect(formatMetric(0, 'ratio')).toBe('0%');
  });

  it('compacts large counts and leaves small ones exact', () => {
    expect(formatMetric(999)).toBe('999');
    expect(formatMetric(1_234)).toBe('1.2K');
    expect(formatMetric(1_240_000)).toBe('1.2M');
  });

  it('shows a duration in the largest unit that keeps it readable', () => {
    expect(formatMetric(4.118, 'seconds')).toBe('4.1s');
    expect(formatMetric(42, 'minutes')).toBe('42m');
    expect(formatMetric(830, 'minutes')).toBe('13.8h');
    expect(formatMetric(6120, 'milliseconds')).toBe('6.1s');
    expect(formatMetric(750, 'seconds')).toBe('12.5m');
    expect(formatMetric(33_048_000, 'milliseconds')).toBe('9.2h');
  });

  it('moves up a unit when rounding reaches the next one', () => {
    expect(formatMetric(59.96, 'seconds')).toBe('1m');
    expect(formatMetric(3599, 'seconds')).toBe('1h');
  });

  it('reads a ratio as 0–1 and a percent as 0–100', () => {
    expect(formatMetric(0.024, 'ratio')).toBe('2.4%');
    expect(formatMetric(41.2, 'percent')).toBe('41.2%');
  });

  it('lists a breakdown largest first under Meta’s own keys', () => {
    expect(formatMetric({ love: 3, like: 1_234 })).toBe('Like 1.2K · Love 3');
    expect(formatMetric({ 'other clicks': 35, 'link clicks': 60 })).toBe(
      'Link clicks 60 · Other clicks 35',
    );
  });

  it('shows an empty breakdown as 0', () => {
    expect(formatMetric({})).toBe('0');
  });
});

describe('accountMetricRows', () => {
  it('lists a TikTok account’s totals', () => {
    expect(
      accountMetricRows({
        platform: 'tiktok',
        audience_ages: null,
        audience_genders: null,
        audience_countries: null,
        audience_cities: null,
        followers_count: 1200,
        following_count: 30,
        total_likes: 9800,
        videos_count: 42,
        daily: [],
      }),
    ).toEqual([
      {
        key: 'followers_count',
        label: 'Followers',
        format: 'count',
        value: 1200,
      },
      {
        key: 'following_count',
        label: 'Following',
        format: 'count',
        value: 30,
      },
      { key: 'total_likes', label: 'Likes', format: 'count', value: 9800 },
      { key: 'videos_count', label: 'Videos', format: 'count', value: 42 },
    ]);
  });

  it('lists an Instagram account’s totals, then its last 30 days', () => {
    const rows = accountMetricRows({
      platform: 'instagram',
      followers_count: 5200,
      follows_count: 310,
      media_count: 128,
      last_30_days: {
        views: 48_000,
        reach: 21_000,
        accounts_engaged: 1900,
        total_interactions: 3400,
        likes: 2800,
        comments: 190,
        shares: 240,
        saves: 170,
        reposts: 12,
        replies: 30,
        profile_links_taps: 44,
        follows_and_unfollows: { follower: 120, non_follower: 9 },
      },
      daily: [],
    });

    expect(labels(rows)).toEqual([
      'Followers',
      'Following',
      'Posts',
      'Views · 30d',
      'Reach · 30d',
      'Engaged · 30d',
      'Interactions · 30d',
    ]);
    expect(rows[3]?.value).toBe(48_000);
  });

  it('lists a Facebook Page’s followers', () => {
    expect(
      labels(
        accountMetricRows({
          platform: 'facebook_page',
          followers_count: 870,
          daily: [],
        }),
      ),
    ).toEqual(['Followers']);
  });

  it('lists a YouTube channel’s live counts', () => {
    expect(
      accountMetricRows({
        platform: 'youtube',
        audience_ages: null,
        audience_genders: null,
        views_by_country: null,
        statistics: {
          subscriber_count: 12_300,
          view_count: 987_654,
          video_count: null,
        },
        daily: [],
        daily_by_content_type: [],
      }),
    ).toEqual([
      {
        key: 'subscriber_count',
        label: 'Subscribers',
        format: 'count',
        value: 12_300,
      },
      { key: 'view_count', label: 'Views', format: 'count', value: 987_654 },
      { key: 'video_count', label: 'Videos', format: 'count', value: null },
    ]);
  });
});

describe('accountMetricSkeleton', () => {
  it('draws the same rows a loaded Instagram account has', () => {
    expect(labels(accountMetricSkeleton('instagram'))).toEqual([
      'Followers',
      'Following',
      'Posts',
      'Views · 30d',
      'Reach · 30d',
      'Engaged · 30d',
      'Interactions · 30d',
    ]);
  });
});

describe('accountMetricNote', () => {
  it('says a YouTube channel’s counts are live and its daily views trail', () => {
    expect(accountMetricNote({ platform: 'youtube' })).toBe(
      'Subscribers, views and videos are live counts. The trend shows daily views from YouTube Analytics, by Pacific-time day, 48–72 hours behind.',
    );
  });
});

describe('accountTrend', () => {
  const tiktokDay = (
    date: string,
    followers_count: number | null,
  ): TikTokAccountDay => ({
    date,
    followers_count,
    daily_new_followers: null,
    daily_lost_followers: null,
    video_views: null,
    profile_views: null,
    likes: null,
    comments: null,
    shares: null,
  });

  const pageDay = (
    date: string,
    page_follows: number | null,
  ): FacebookPageDay => ({
    date,
    page_media_view: null,
    page_total_media_view_unique: null,
    page_follows,
    page_daily_follows_unique: null,
    page_daily_unfollows_unique: null,
    page_post_engagements: null,
    page_views_total: null,
    page_video_views: null,
    page_total_actions: null,
  });

  it('follows a TikTok account’s followers, skipping unreported days and keeping zeros', () => {
    expect(
      accountTrend({
        platform: 'tiktok',
        audience_ages: null,
        audience_genders: null,
        audience_countries: null,
        audience_cities: null,
        followers_count: 1200,
        following_count: null,
        total_likes: null,
        videos_count: null,
        daily: [
          tiktokDay('2026-10-01', 0),
          tiktokDay('2026-10-02', null),
          tiktokDay('2026-10-03', 1200),
        ],
      }),
    ).toEqual({
      label: 'Followers',
      points: [
        { date: '2026-10-01', value: 0 },
        { date: '2026-10-03', value: 1200 },
      ],
      breakdown: [],
    });
  });

  it('follows an Instagram account’s daily reach, the only daily metric Meta gives', () => {
    expect(
      accountTrend({
        platform: 'instagram',
        followers_count: null,
        follows_count: null,
        media_count: null,
        last_30_days: {
          views: null,
          reach: null,
          accounts_engaged: null,
          total_interactions: null,
          likes: null,
          comments: null,
          shares: null,
          saves: null,
          reposts: null,
          replies: null,
          profile_links_taps: null,
          follows_and_unfollows: null,
        },
        daily: [
          { date: '2026-10-01', reach: 900 },
          { date: '2026-10-02', reach: null },
        ],
      }),
    ).toEqual({
      label: 'Reach',
      points: [{ date: '2026-10-01', value: 900 }],
      breakdown: [],
    });
  });

  it('follows a Facebook Page’s end-of-day followers', () => {
    expect(
      accountTrend({
        platform: 'facebook_page',
        followers_count: 870,
        daily: [pageDay('2026-10-01', 860), pageDay('2026-10-02', 870)],
      }),
    ).toEqual({
      label: 'Followers',
      points: [
        { date: '2026-10-01', value: 860 },
        { date: '2026-10-02', value: 870 },
      ],
      breakdown: [],
    });
  });

  const youtubeDay = (
    date: string,
    views: number | null,
  ): YouTubeAccountDay => ({
    date,
    views,
    engaged_views: null,
    estimated_minutes_watched: null,
    average_view_duration: null,
    likes: null,
    comments: null,
    shares: null,
    subscribers_gained: null,
    subscribers_lost: null,
  });

  const CHANNEL: YouTubeAccountMetrics = {
    platform: 'youtube',
    audience_ages: null,
    audience_genders: null,
    views_by_country: null,
    statistics: { subscriber_count: null, view_count: null, video_count: null },
    daily: [youtubeDay('2026-10-12', 100), youtubeDay('2026-10-13', 900)],
    daily_by_content_type: [
      { ...youtubeDay('2026-10-12', 100), content_type: 'VIDEO_ON_DEMAND' },
      { ...youtubeDay('2026-10-13', 700), content_type: 'SHORTS' },
      { ...youtubeDay('2026-10-13', 200), content_type: 'VIDEO_ON_DEMAND' },
      { ...youtubeDay('2026-10-13', 5), content_type: 'PODCAST_EPISODE' },
      { ...youtubeDay('2026-10-13', null), content_type: 'LIVE_STREAM' },
    ],
  };

  it('follows a YouTube channel’s daily views, split by YouTube’s content types as reported', () => {
    expect(accountTrend(CHANNEL)).toEqual({
      label: 'Views',
      points: [
        { date: '2026-10-12', value: 100 },
        { date: '2026-10-13', value: 900 },
      ],
      breakdown: [
        {
          key: 'VIDEO_ON_DEMAND',
          label: 'Videos',
          points: [
            { date: '2026-10-12', value: 100 },
            { date: '2026-10-13', value: 200 },
          ],
        },
        {
          key: 'SHORTS',
          label: 'Shorts',
          points: [{ date: '2026-10-13', value: 700 }],
        },
        {
          key: 'PODCAST_EPISODE',
          label: 'Podcast episode',
          points: [{ date: '2026-10-13', value: 5 }],
        },
      ],
    });
  });
});

describe('hasAnalytics', () => {
  it.each([
    ['tiktok', true],
    ['instagram', true],
    ['facebook_page', true],
    ['youtube', true],
    ['x', false],
    ['linkedin', false],
  ])('is %s → %s', (platform, expected) => {
    expect(hasAnalytics(platform)).toBe(expected);
  });
});

describe('hasPostAnalytics', () => {
  it('is true only for a variant that published to a network with analytics', () => {
    expect(
      hasPostAnalytics({ platform: 'instagram', status: 'published' }),
    ).toBe(true);
    expect(
      hasPostAnalytics({ platform: 'facebook_page', status: 'published' }),
    ).toBe(true);
    expect(hasPostAnalytics({ platform: 'tiktok', status: 'failed' })).toBe(
      false,
    );
    expect(hasPostAnalytics({ platform: 'x', status: 'published' })).toBe(
      false,
    );
  });

  it('narrows the variant’s platform to a network with analytics', () => {
    const variant: { platform: PostPlatform; status: PostVariantStatus } = {
      platform: 'instagram',
      status: 'published',
    };

    if (hasPostAnalytics(variant)) {
      expectTypeOf(variant.platform).toEqualTypeOf<AnalyticsPlatform>();
    }
  });
});
