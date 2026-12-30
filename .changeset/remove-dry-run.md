---
'@postrun/js': minor
'@postrun/react': minor
---

`dry_run` is gone from every request and response. The API refuses a request that sends it with `validation_failed`, and nothing is published, changed or deleted.

To check a post before you send it, use `postsValidate`, or `postsValidateOptions` with TanStack Query. It takes the same body as `postsCreate`, and returns every problem in `issues` and how much of each platform limit the post uses.

```ts
// Before
await postsCreate({ client, body: { ...post, dry_run: true } });

// After
const { data } = await postsValidate({ client, body: post });
```

`postsValidate` checks a post for publishing, so its `publish` is `now` or `schedule`, never `draft`.

Rename these types where you import them. Without `dry_run` they were copies of types that already exist:

- `PostWriteResult` is `Post`
- `CommentWriteResult` is `PostComment`
- `StoredCommentWrite` is `CommentWrite`

The validators in `@postrun/js/schemas` change the same way: use `zPost`, `zPostComment` and `zCommentWrite`.

`deleted` is now always `true` in the answer of `variantsDelete`, `variantsDeleteComment` and `variantsWithdrawCommentWrite`. These calls no longer take a `query`.

A comment or a reply on a private YouTube video is refused at once with the new `ErrorCode` `youtube_video_private` (409), because YouTube does not allow comments there. `variantsUpdateCommentWrite` can return it too. When the video becomes private before the channel owner approves, the `CommentWrite` ends `failed` with that code in its `error`.
