---
'@postrun/react': minor
'@postrun/js': minor
---

Previews are ready for hosts that review posts.

- **Every card takes a `mediaOverlay` and `onMediaClick`.** The overlay is drawn
  over each photo, video, mosaic tile, grid cell, document page and Reel, and is
  placed over the whole photo (`coverBox`), so a spot saved on the photo lands in
  the same place whatever the crop. Clicks pass through it except on elements
  that set `pointer-events: auto`. A photo is clicked through a transparent
  button named by its alt text; "+N" is named "3 more photos" and reports the
  first hidden photo. A video with its own controls keeps its clicks.
- **`hideCounts`** draws actions as icons only. **`theme="inherit"`** follows the
  host's `color-scheme`.
- **New `FacebookPostPreview`,** built from parts like the others:
  - photo, and grids for 2/3/4/5+ photos;
  - video and Reel;
  - link card;
  - "See more".
- **New `XLinkCard` part.**
- **`tokenizeCaption(network, text)`:** each network's hashtag, link and mention
  rules, shared by the cards and the host's editor. `network` is the SDK
  platform: `'x' | 'linkedin' | 'instagram' | 'tiktok' | 'facebook_page'`.
- **Instagram crops as it will publish:** the feed frame takes the first photo's
  shape, kept between 4:5 and 1.91:1, for every carousel slide (was always 1:1).
- **Fixes:**
  - an X caption is always drawn as text, never parsed as HTML;
  - X photos and the header no longer link to an empty x.com status, and the
    quoted card is drawn only when `settings.quote_tweet_id` is set;
  - X video shows its first frame.
- **Breaking for anyone who builds `ResolvedMedia` by hand:** it now carries the
  media asset's `id`.
- **X draws its own media and header,** so `components.MediaImg` now reaches only
  the react-tweet parts you render yourself; `AvatarImg` still applies.
