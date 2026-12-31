---
'@postrun/react': minor
---

`ExpandableText`, the text fold the post previews use, is now exported, with its `ExpandableTextProps`. It shows the whole words that fit in `lines` and ends them with an inline "… more", which opens the full text:

```tsx
import { ExpandableText } from '@postrun/react';

<ExpandableText text={comment} lines={6} moreLabel="Read more" lessLabel="Show less" />;
```

It also fixes two things in the previews that fold their caption (Instagram, TikTok, LinkedIn, Facebook and YouTube):

- A caption that begins with an extremely long word, or has no words (only emoji or line breaks), now folds too. Before, it overflowed its lines. Captions whose first word fits are cut where they were.
- "more" and "less" are now one button, so a keyboard user keeps their place when it switches. It goes away when an expanded caption is edited down to a text that fits.
