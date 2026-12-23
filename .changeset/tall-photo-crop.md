---
'@postrun/js': patch
'@postrun/react': patch
---

**A single tall photo is cropped as the feed crops it.** `<XPostPreview>` crops a photo taller than 3:4 to 3:4, and `<LinkedInPostPreview>` keeps one photo between 4:5 and 3:1. Before, a long screenshot stretched the card to its full height.
