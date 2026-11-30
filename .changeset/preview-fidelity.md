---
'@postrun/react': patch
'@postrun/js': patch
---

Previews look like today's X and LinkedIn feeds.

- **X card is a feed post, not a tweet embed.** One header line (name, badge,
  @handle, "· now", "⋯" on the right), a 40px avatar column with the text,
  media and actions beside it, text at 15px on 20px, and six icon-only actions:
  reply, repost, like, views, bookmark, share. No X logo or Follow button. Dark
  mode is X's black (`#000`), not the old navy, in every theme. Media corners are
  16px. A connection without a username shows "Name · now" (no bare "@").
  `XPreviewRoot` now draws the avatar, so custom parts sit beside it.
- **LinkedIn photo layouts follow LinkedIn's rule.** From three photos on, a
  landscape first photo spans the top with the rest in one row below; a
  portrait or square one takes the left column with the rest stacked on the
  right. Five or more show four tiles, the last with "+N"; pins and "+N" clicks
  work as before.
- **LinkedIn's actions fit narrow cards.** Under 400px wide, each icon sits over
  a 12px label, as in LinkedIn's app, so "Send" is never cut off.
