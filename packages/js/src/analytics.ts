import type {
  AccountMetrics,
  FacebookPageMetrics,
  FacebookPostMetrics,
  InstagramAccountMetrics,
  InstagramPostMetrics,
  PostMetrics,
  PostVariantStatus,
  TikTokAccountMetrics,
  TikTokPostMetrics,
  YouTubeAccountContentTypeDay,
  YouTubeChannelStatistics,
  YouTubeVideoAnalytics,
  YouTubeVideoStatistics,
} from './client/types.gen';
// From `./resources`, which re-declares these names: importing the generated
// ones too gives the d.ts bundle two symbols under one exported name, and
// @postrun/react's inferred hook types then fail TS2742.
import type { PostPlatform, PostType } from './resources';

/**
 * Presentation helpers for the analytics reads (`postsGetAnalytics`,
 * `connectionsGetAnalytics`). The wire keeps each network's own field names;
 * these carry the domain knowledge a UI needs on top: which metrics apply to a
 * post type, their labels, and their units. Pure — pin them in tests.
 */

/** How to read a metric's number: `ratio` is 0–1, `percent` is 0–100. */
export type MetricFormat =
  | 'count'
  | 'seconds'
  | 'milliseconds'
  | 'minutes'
  | 'ratio'
  | 'percent';

/** A count, a breakdown keyed by the network's own type names, or `null` when
 * the network didn't report it. */
export type MetricValue = number | Record<string, number> | null;

export interface MetricRow {
  key: string;
  label: string;
  format: MetricFormat;
  value: MetricValue;
  /** Set when the value is a breakdown by type, even while it is `null`, so a
   * layout can give it room before it loads. */
  breakdown?: true;
}

/** A post's metrics from one source, and how current they are. */
export interface MetricSection {
  key: string;
  /** Names the source when the network reports from more than one, else
   * `null`. */
  title: string | null;
  /** How current the numbers are. While `rows` is `null`, why they aren't
   * there yet. */
  note: string;
  /** The few numbers to read first and show largest, such as views and reach.
   * Empty when the section has none, as while `rows` is `null`. */
  headline: MetricRow[];
  /** The section's other metrics, in display order. `null` while the network
   * is still processing them. */
  rows: MetricRow[] | null;
}

export interface MetricPoint {
  date: string;
  value: number;
}

export interface MetricSeries {
  key: string;
  label: string;
  points: MetricPoint[];
}

const ANALYTICS_PLATFORMS = [
  'tiktok',
  'instagram',
  'facebook_page',
  'youtube',
] as const satisfies readonly PostPlatform[];

export type AnalyticsPlatform = (typeof ANALYTICS_PLATFORMS)[number];

/** Whether Postrun reads analytics for this network. */
export function hasAnalytics(platform: string): platform is AnalyticsPlatform {
  return ANALYTICS_PLATFORMS.some((supported) => supported === platform);
}

/** Only a published variant on a network with analytics has metrics to read.
 * Narrows `platform`, so the variant can go straight to code keyed by
 * `AnalyticsPlatform`. */
export function hasPostAnalytics<
  Variant extends { platform: PostPlatform; status: PostVariantStatus },
>(variant: Variant): variant is Variant & { platform: AnalyticsPlatform } {
  return variant.status === 'published' && hasAnalytics(variant.platform);
}

interface MetricField<Key> {
  key: Key;
  label: string;
  format?: MetricFormat;
  headline?: true;
  breakdown?: true;
}

type Fields<Metrics> = readonly MetricField<
  Exclude<keyof Metrics, 'platform'>
>[];

// `total_time_watched` is left out: next to views and average watch time it
// adds nothing a reader acts on.
const TIKTOK_POST: Fields<TikTokPostMetrics> = [
  { key: 'video_views', label: 'Views', headline: true },
  { key: 'reach', label: 'Reach', headline: true },
  { key: 'likes', label: 'Likes', headline: true },
  { key: 'comments', label: 'Comments' },
  { key: 'shares', label: 'Shares' },
  { key: 'favorites', label: 'Saves' },
  { key: 'average_time_watched', label: 'Avg. watch time', format: 'seconds' },
  { key: 'full_video_watched_rate', label: 'Completion', format: 'ratio' },
  { key: 'new_followers', label: 'New followers' },
  { key: 'profile_views', label: 'Profile views' },
];

const INSTAGRAM_SHARED: Fields<InstagramPostMetrics> = [
  { key: 'views', label: 'Views', headline: true },
  { key: 'reach', label: 'Reach', headline: true },
  { key: 'likes', label: 'Likes', headline: true },
  { key: 'comments', label: 'Comments' },
  { key: 'shares', label: 'Shares' },
  { key: 'saved', label: 'Saves' },
  { key: 'reposts', label: 'Reposts' },
  { key: 'total_interactions', label: 'Interactions' },
];

// Meta reports these for single image and carousel posts only.
const INSTAGRAM_FEED: Fields<InstagramPostMetrics> = [
  ...INSTAGRAM_SHARED,
  { key: 'follows', label: 'Follows' },
  { key: 'profile_visits', label: 'Profile visits' },
  { key: 'profile_activity', label: 'Profile activity' },
];

const INSTAGRAM_REEL: Fields<InstagramPostMetrics> = [
  ...INSTAGRAM_SHARED,
  {
    key: 'ig_reels_avg_watch_time',
    label: 'Avg. watch time',
    format: 'milliseconds',
  },
  {
    key: 'ig_reels_video_view_total_time',
    label: 'Watch time',
    format: 'milliseconds',
  },
  { key: 'reels_skip_rate', label: 'Skip rate', format: 'percent' },
];

const FACEBOOK_FEED: Fields<FacebookPostMetrics> = [
  { key: 'post_media_view', label: 'Views', headline: true },
  { key: 'post_total_media_view_unique', label: 'Viewers', headline: true },
  { key: 'post_clicks', label: 'Clicks', headline: true },
  { key: 'comments', label: 'Comments' },
  { key: 'shares', label: 'Shares' },
  {
    key: 'post_reactions_by_type_total',
    label: 'Reactions',
    breakdown: true,
  },
  { key: 'post_clicks_by_type', label: 'Clicks by type', breakdown: true },
];

const FACEBOOK_REEL: Fields<FacebookPostMetrics> = [
  { key: 'blue_reels_play_count', label: 'Plays', headline: true },
  {
    key: 'post_video_avg_time_watched',
    label: 'Avg. watch time',
    format: 'milliseconds',
    headline: true,
  },
  { key: 'post_video_followers', label: 'New followers', headline: true },
  { key: 'fb_reels_total_plays', label: 'Total plays' },
  { key: 'fb_reels_replay_count', label: 'Replays' },
  { key: 'post_video_view_time', label: 'Watch time', format: 'milliseconds' },
  {
    key: 'post_video_likes_by_reaction_type',
    label: 'Reactions',
    breakdown: true,
  },
];

const YOUTUBE_STATISTICS: Fields<YouTubeVideoStatistics> = [
  { key: 'view_count', label: 'Views', headline: true },
  { key: 'like_count', label: 'Likes', headline: true },
  { key: 'comment_count', label: 'Comments', headline: true },
];

const YOUTUBE_ANALYTICS: Fields<YouTubeVideoAnalytics> = [
  { key: 'views', label: 'Views' },
  { key: 'engaged_views', label: 'Engaged views' },
  { key: 'estimated_minutes_watched', label: 'Watch time', format: 'minutes' },
  {
    key: 'average_view_duration',
    label: 'Avg. view duration',
    format: 'seconds',
  },
  {
    key: 'average_view_percentage',
    label: 'Avg. % viewed',
    format: 'percent',
  },
  { key: 'shares', label: 'Shares' },
  { key: 'dislikes', label: 'Dislikes' },
  { key: 'subscribers_gained', label: 'Subscribers gained' },
  { key: 'subscribers_lost', label: 'Subscribers lost' },
  { key: 'videos_added_to_playlists', label: 'Added to playlists' },
];

const TIKTOK_NOTE =
  'TikTok updates these numbers 24–48 hours after the activity.';
const META_NOTE = 'Meta updates these numbers within 48 hours of the activity.';

/** `metrics` is `null` for a skeleton: the rows a loaded read will have, with
 * no values yet. */
function rowsOf<Key extends string>(
  fields: readonly MetricField<Key>[],
  metrics: Record<Key, MetricValue> | null,
): MetricRow[] {
  return fields.map(({ key, label, format = 'count', breakdown }) => ({
    key,
    label,
    format,
    value: metrics?.[key] ?? null,
    ...(breakdown && { breakdown }),
  }));
}

function sectionOf<Key extends string>(
  section: Pick<MetricSection, 'key' | 'title' | 'note'>,
  fields: readonly MetricField<Key>[],
  metrics: Record<Key, MetricValue> | null,
): MetricSection {
  const rows = rowsOf(fields, metrics);
  const headline = new Set<string>(
    fields.filter((field) => field.headline).map((field) => field.key),
  );

  return {
    ...section,
    headline: rows.filter((row) => headline.has(row.key)),
    rows: rows.filter((row) => !headline.has(row.key)),
  };
}

const UNTITLED = { key: 'metrics', title: null } as const;
const YOUTUBE_LIVE = {
  key: 'statistics',
  title: 'Live counts',
  note: 'YouTube counts a view as soon as the video starts playing, autoplay included.',
} as const;
const YOUTUBE_TOTALS = {
  key: 'analytics',
  title: 'YouTube Analytics',
  note: 'Lifetime totals, 48–72 hours behind the live counts. Engaged views leave out autoplays that stop at the first frame.',
} as const;

/**
 * The metrics that apply to a post, by source, in display order. Meta reports
 * different metrics for Reels than for other posts, so `postType` (the
 * variant's `post_type`) picks the set; a metric that doesn't apply is left out
 * rather than shown as unreported.
 *
 * A YouTube video has two sections. `statistics` holds YouTube's live counts.
 * `analytics` holds YouTube Analytics' lifetime totals, which trail the live
 * counts by 48–72 hours; its `rows` are `null` until YouTube has processed the
 * video's first day. Its views sit beside engaged views from the same days, so
 * the two compare. Its likes and comments are left out: the live counts are
 * the same numbers, current.
 */
export function postMetricSections(
  metrics: PostMetrics,
  postType: PostType | null,
): MetricSection[] {
  switch (metrics.platform) {
    case 'tiktok':
      return [
        sectionOf({ ...UNTITLED, note: TIKTOK_NOTE }, TIKTOK_POST, metrics),
      ];
    case 'instagram':
      return [
        sectionOf(
          { ...UNTITLED, note: META_NOTE },
          postType === 'reel' ? INSTAGRAM_REEL : INSTAGRAM_FEED,
          metrics,
        ),
      ];
    case 'facebook_page':
      return [
        sectionOf(
          { ...UNTITLED, note: META_NOTE },
          postType === 'reel' ? FACEBOOK_REEL : FACEBOOK_FEED,
          metrics,
        ),
      ];
    case 'youtube':
      return [
        sectionOf(YOUTUBE_LIVE, YOUTUBE_STATISTICS, metrics.statistics),
        metrics.analytics === null
          ? {
              ...YOUTUBE_TOTALS,
              note: 'YouTube is still processing this video. Watch time, engaged views and more appear 48–72 hours after the end of the day it went live.',
              headline: [],
              rows: null,
            }
          : sectionOf(YOUTUBE_TOTALS, YOUTUBE_ANALYTICS, metrics.analytics),
      ];
  }
}

/**
 * The sections {@link postMetricSections} will return for a post on
 * `platform`, every value `null`: the shape to draw while the read loads, so
 * the loaded numbers land without moving the layout. A YouTube video's
 * YouTube Analytics section is drawn processed.
 */
export function postMetricSkeleton(
  platform: AnalyticsPlatform,
  postType: PostType | null,
): MetricSection[] {
  switch (platform) {
    case 'tiktok':
      return [sectionOf({ ...UNTITLED, note: TIKTOK_NOTE }, TIKTOK_POST, null)];
    case 'instagram':
      return [
        sectionOf(
          { ...UNTITLED, note: META_NOTE },
          postType === 'reel' ? INSTAGRAM_REEL : INSTAGRAM_FEED,
          null,
        ),
      ];
    case 'facebook_page':
      return [
        sectionOf(
          { ...UNTITLED, note: META_NOTE },
          postType === 'reel' ? FACEBOOK_REEL : FACEBOOK_FEED,
          null,
        ),
      ];
    case 'youtube':
      return [
        sectionOf(YOUTUBE_LIVE, YOUTUBE_STATISTICS, null),
        sectionOf(YOUTUBE_TOTALS, YOUTUBE_ANALYTICS, null),
      ];
  }
}

/**
 * Every section's rows from {@link postMetricSections}, in one list.
 *
 * @deprecated Use `postMetricSections`: a YouTube video reports from two
 * sources, and only the section titles tell its two "Views" apart.
 */
export function postMetricRows(
  metrics: PostMetrics,
  postType: PostType | null,
): MetricRow[] {
  return postMetricSections(metrics, postType).flatMap((section) => [
    ...section.headline,
    ...(section.rows ?? []),
  ]);
}

const TIKTOK_ACCOUNT: Fields<Omit<TikTokAccountMetrics, 'daily'>> = [
  { key: 'followers_count', label: 'Followers' },
  { key: 'following_count', label: 'Following' },
  { key: 'total_likes', label: 'Likes' },
  { key: 'videos_count', label: 'Videos' },
];

const INSTAGRAM_ACCOUNT: Fields<
  Omit<InstagramAccountMetrics, 'daily' | 'last_30_days'>
> = [
  { key: 'followers_count', label: 'Followers' },
  { key: 'follows_count', label: 'Following' },
  { key: 'media_count', label: 'Posts' },
];

const INSTAGRAM_LAST_30_DAYS: Fields<InstagramAccountMetrics['last_30_days']> =
  [
    { key: 'views', label: 'Views · 30d' },
    { key: 'reach', label: 'Reach · 30d' },
    { key: 'accounts_engaged', label: 'Engaged · 30d' },
    { key: 'total_interactions', label: 'Interactions · 30d' },
  ];

const FACEBOOK_ACCOUNT: Fields<Omit<FacebookPageMetrics, 'daily'>> = [
  { key: 'followers_count', label: 'Followers' },
];

const YOUTUBE_ACCOUNT: Fields<YouTubeChannelStatistics> = [
  { key: 'subscriber_count', label: 'Subscribers' },
  { key: 'view_count', label: 'Views' },
  { key: 'video_count', label: 'Videos' },
];

/** An account's headline numbers, in display order. */
export function accountMetricRows(metrics: AccountMetrics): MetricRow[] {
  switch (metrics.platform) {
    case 'tiktok':
      return rowsOf(TIKTOK_ACCOUNT, metrics);
    case 'instagram':
      return [
        ...rowsOf(INSTAGRAM_ACCOUNT, metrics),
        ...rowsOf(INSTAGRAM_LAST_30_DAYS, metrics.last_30_days),
      ];
    case 'facebook_page':
      return rowsOf(FACEBOOK_ACCOUNT, metrics);
    case 'youtube':
      return rowsOf(YOUTUBE_ACCOUNT, metrics.statistics);
  }
}

/** The rows {@link accountMetricRows} will return for an account on
 * `platform`, every value `null`: the shape to draw while the read loads. */
export function accountMetricSkeleton(
  platform: AnalyticsPlatform,
): MetricRow[] {
  switch (platform) {
    case 'tiktok':
      return rowsOf(TIKTOK_ACCOUNT, null);
    case 'instagram':
      return [
        ...rowsOf(INSTAGRAM_ACCOUNT, null),
        ...rowsOf(INSTAGRAM_LAST_30_DAYS, null),
      ];
    case 'facebook_page':
      return rowsOf(FACEBOOK_ACCOUNT, null);
    case 'youtube':
      return rowsOf(YOUTUBE_ACCOUNT, null);
  }
}

/** How current an account's numbers are, to show with them. Depends only on
 * the network, so it can show while the numbers load. */
export function accountMetricNote(metrics: {
  platform: AnalyticsPlatform;
}): string {
  switch (metrics.platform) {
    case 'tiktok':
      return TIKTOK_NOTE;
    case 'instagram':
    case 'facebook_page':
      return META_NOTE;
    case 'youtube':
      return 'Subscribers, views and videos are live counts. The trend shows daily views from YouTube Analytics, by Pacific-time day, 48–72 hours behind.';
  }
}

function pointsOf<Key extends string>(
  daily: ReadonlyArray<{ date: string } & Record<Key, number | null>>,
  key: Key,
): MetricPoint[] {
  return daily.flatMap((day) => {
    const value = day[key];

    return value === null ? [] : [{ date: day.date, value }];
  });
}

const YOUTUBE_CONTENT_TYPES: Record<string, string> = {
  VIDEO_ON_DEMAND: 'Videos',
  SHORTS: 'Shorts',
  LIVE_STREAM: 'Live',
  STORY: 'Stories',
  UNSPECIFIED: 'Unspecified',
};
const CONTENT_TYPE_ORDER = Object.keys(YOUTUBE_CONTENT_TYPES);

const contentTypeRank = (type: string) => {
  const rank = CONTENT_TYPE_ORDER.indexOf(type);

  return rank === -1 ? CONTENT_TYPE_ORDER.length : rank;
};

const contentTypeLabel = (type: string) =>
  YOUTUBE_CONTENT_TYPES[type] ??
  capitalize(type.toLowerCase().replaceAll('_', ' '));

function viewsByContentType(
  days: readonly YouTubeAccountContentTypeDay[],
): MetricSeries[] {
  const byType = new Map<string, YouTubeAccountContentTypeDay[]>();

  for (const day of days) {
    byType.set(day.content_type, [
      ...(byType.get(day.content_type) ?? []),
      day,
    ]);
  }

  return [...byType]
    .sort(([a], [b]) => contentTypeRank(a) - contentTypeRank(b))
    .map(([type, typeDays]) => ({
      key: type,
      label: contentTypeLabel(type),
      points: pointsOf(typeDays, 'views'),
    }))
    .filter((series) => series.points.length > 0);
}

/**
 * The account's main daily series for a trend line, oldest first, leaving out
 * days the network didn't report. Instagram's is reach: it is the only account
 * metric Meta reports per day. YouTube's is daily views from YouTube Analytics.
 *
 * `breakdown` is the same series split by the network's own content types, one
 * series per type, where the network reports them: YouTube's Videos, Shorts and
 * Live. It is empty for other networks.
 */
export function accountTrend(metrics: AccountMetrics): {
  label: string;
  points: MetricPoint[];
  breakdown: MetricSeries[];
} {
  switch (metrics.platform) {
    case 'tiktok':
      return {
        label: 'Followers',
        points: pointsOf(metrics.daily, 'followers_count'),
        breakdown: [],
      };
    case 'instagram':
      return {
        label: 'Reach',
        points: pointsOf(metrics.daily, 'reach'),
        breakdown: [],
      };
    case 'facebook_page':
      return {
        label: 'Followers',
        points: pointsOf(metrics.daily, 'page_follows'),
        breakdown: [],
      };
    case 'youtube':
      return {
        label: 'Views',
        points: pointsOf(metrics.daily, 'views'),
        breakdown: viewsByContentType(metrics.daily_by_content_type),
      };
  }
}

// Pinned to en-US to match the English labels: a reader's locale would turn
// "1.2K" into "12L" (en-IN) next to them.
const COUNT = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const PERCENT = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 1,
});
const unit = (name: 'second' | 'minute' | 'hour') =>
  new Intl.NumberFormat('en-US', {
    style: 'unit',
    unit: name,
    unitDisplay: 'narrow',
    maximumFractionDigits: 1,
  });
const SECONDS = unit('second');
const MINUTES = unit('minute');
const HOURS = unit('hour');

// Compared after rounding to the shown precision, so 59.96 s reads "1m", not "60s".
const roundsBelow = (value: number, limit: number) =>
  Math.round(value * 10) / 10 < limit;

function formatDuration(seconds: number): string {
  if (roundsBelow(seconds, 60)) {
    return SECONDS.format(seconds);
  }

  const minutes = seconds / 60;

  return roundsBelow(minutes, 60)
    ? MINUTES.format(minutes)
    : HOURS.format(minutes / 60);
}

function formatNumber(value: number, format: MetricFormat): string {
  switch (format) {
    case 'count':
      return COUNT.format(value);
    case 'seconds':
      return formatDuration(value);
    case 'milliseconds':
      return formatDuration(value / 1000);
    case 'minutes':
      return formatDuration(value * 60);
    case 'ratio':
      return PERCENT.format(value);
    case 'percent':
      return PERCENT.format(value / 100);
  }
}

const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

/**
 * A metric for display. `null` (not reported) reads "—", never a made-up 0. A
 * breakdown lists its types largest first: "Like 1.2K · Love 3".
 */
export function formatMetric(
  value: MetricValue,
  format: MetricFormat = 'count',
): string {
  if (value === null) {
    return '—';
  }

  if (typeof value === 'number') {
    return formatNumber(value, format);
  }

  const entries = Object.entries(value).sort(([, a], [, b]) => b - a);

  return entries.length === 0
    ? '0'
    : entries
        .map(([type, count]) => `${capitalize(type)} ${COUNT.format(count)}`)
        .join(' · ');
}
