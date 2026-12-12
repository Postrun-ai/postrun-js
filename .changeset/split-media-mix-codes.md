---
'@postrun/js': patch
'@postrun/react': patch
---

`media_type_mismatch` is replaced by five specific codes: `media_document_unsupported`, `media_document_not_alone`, `media_gif_not_alone`, `media_multiple_videos` and `media_photos_and_video`. YouTube posts with only images now get `media_kind_mismatch`.
