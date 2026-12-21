---
'@postrun/js': minor
'@postrun/react': minor
---

Every post preview (X, LinkedIn, Instagram, Facebook, TikTok, YouTube) now renders inside its own shadow root, so the page's CSS (Tailwind preflight, resets, global `img`/`svg`/`button` rules) can't change how it looks, and its styles can't leak into the page.

- `className` and `style` now land on the element that holds the card (the shadow host), so sizing, margins and `--pr-*` palette overrides work as before; a class can no longer restyle the card's own border or radius.
- Each `*PreviewRoot`, each `*PostPreview` and `ReelPreview` take `isolated` (default `true`). Pass `isolated={false}` when your own CSS must style the parts you render inside a Root.
- `react-tweet` is now bundled with its styles, which the X preview renders inside its root. You no longer need your bundler to load react-tweet's CSS for the X preview.
- YouTube cards take their font from `--pr-yt-font` (falling back to `Roboto, Arial, sans-serif`). Set that custom property on the preview, for example to a `next/font` variable, instead of passing `style.fontFamily`.
- New dependency: `react-shadow`.
