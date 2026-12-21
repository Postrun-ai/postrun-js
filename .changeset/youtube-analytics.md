---
'@postrun/js': minor
'@postrun/react': minor
---

YouTube analytics.

- Spec sync. `PostMetrics` and `AccountMetrics` gain YouTube: `YouTubePostMetrics` (`statistics`, YouTube's live view, like and comment counts, and `analytics`, YouTube Analytics' lifetime totals, `null` until YouTube has processed the video's first day) and `YouTubeAccountMetrics` (`statistics`, plus `daily` and `daily_by_content_type` for the last 90 Pacific-time days). `ErrorCode` gains `youtube_analytics_unavailable`. `RequestLog`, `RequestLogSummary` and `RequestLogError` are named types.
- `hasAnalytics` and `hasPostAnalytics` are true for `youtube`.
- `postMetricSections(metrics, postType)` returns a post's metrics by source, each `MetricSection` with a `title`, a `note` saying how current the numbers are, and its `rows`. A YouTube video has two: its live counts, and its YouTube Analytics totals, whose `rows` are `null` (and `note` says YouTube is still processing) until YouTube has them. TikTok, Instagram and Facebook posts have one untitled section. `postMetricRows` is deprecated: it flattens the sections, so a YouTube video's two "Views" rows can't be told apart.
- Each `MetricSection` has `headline`, the few numbers to show first and largest (a post's views, reach and likes; a YouTube video's live counts), and `rows`, the rest. `postMetricRows` still lists every row, headline first, so a Facebook post's breakdowns now come last and a Facebook reel leads with plays, average watch time and new followers.
- `postMetricSkeleton(platform, postType)` and `accountMetricSkeleton(platform)` return the sections and rows a read will have, with `null` values, so a loading state can draw the final layout.
- `MetricRow.breakdown` is `true` on a metric whose value is a breakdown by type, even while it's `null`.
- `accountMetricNote(metrics)` says how current an account's numbers are. It needs only `{ platform }`, so it can show while the numbers load.
- `accountTrend` returns `breakdown`: the trend split by the network's own content types, one `MetricSeries` per type. A YouTube channel's daily views split into Videos, Shorts and Live; other networks return `[]`.
- `MetricFormat` gains `minutes`.
