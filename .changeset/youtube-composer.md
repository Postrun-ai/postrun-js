---
'@postrun/js': minor
'@postrun/react': minor
---

YouTube composer support.

- `@postrun/js`: `youtube-options` — `YouTubeOptionsValue` (the contract's YouTube settings, so editing keeps every saved setting), `youtubeMissingFields` / `youtubeOptionsReady` for the title, visibility and made-for-kids choices YouTube requires, `youtubeSettings` / `youtubeOptionsFromSettings`, `addYouTubeTags`, and YouTube's own wording: the visibility, made-for-kids and license choices, the COPPA notice, and the upload notice its API Terms of Service (§9.1) require beside the upload button.
- `@postrun/react`: `YouTubePostPreview` — the Shorts player for a `short`, the watch page for a long-form video: the custom thumbnail (else the video's first frame), the title clamped as YouTube clamps it, the Unlisted/Private label, the channel, the description folded at three lines with its links, hashtags and timestamps highlighted, "How this was made" for altered content and "Comments are turned off" for a video made for kids. No invented views, dates or counts; before the video is ready it shows the player's shape and what it waits for. Composable through `YouTubePreviewRoot` and its parts. `YouTubeUploadNotice` renders the required upload notice. `tokenizeCaption` highlights a YouTube description (`'youtube'`). The watch page and Shorts player are adapted from `@gobrand/social-previews` (MIT).
