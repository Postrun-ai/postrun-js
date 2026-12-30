---
'@postrun/js': major
'@postrun/react': major
---

Every error now has the same fields. The text for developers is `detail`, as it already was on a refused request. It was `message` on the errors of posts, media, analytics, comments and request logs. The API already sends `detail`, so with version 7 `message` is `undefined` there.

```ts
// Before
console.error(variant.error?.message);

// After
console.error(variant.error?.detail);
```

Rename `message` to `detail` where you read:

- `error` and `warnings` of a post variant, and `error` of a comment write or an approval item
- `error` of a media asset, and `warnings` and `errors` in its `per_platform`
- `error` of a post's analytics, and `last_error` of a tracked post
- `error` of a request log, where `detail` is optional

`display_error`, the sentence you can show your user, keeps its name, and the error of a request log now has it too. `PostrunError` does not change.

New:

- `variant.error` can have `hint`, `allowed` and `got`: what to change, the values the platform accepts, and the value it got.
- The types `ErrorDetails`, for the fields every error shares, and `MediaError`.
- `usePost`, `useCalendar`, `usePostsInfinite` and `useMedia` return the named types `Post`, `PostList` and `Media`, so your editor shows `PostVariantError` and `MediaError` instead of their full contents.
- The READMEs show how to follow a post until it is published or failed. `postsCreate` with `publish: 'now'` answers while the variants are still `publishing`, so its answer never shows a failure. In React, pass the new post's ID to `usePost`. Elsewhere, read the post again with `postsGet`.
