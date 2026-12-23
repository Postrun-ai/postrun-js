---
'@postrun/react': minor
---

Comments on a published Facebook Page or Instagram post.

- `useComments({ postId, variantId }, { parentId })` lists a post's comments, or the replies to one of them, with `loadMore()`.
- `useCreateComment`, `useUpdateComment` and `useDeleteComment` write, reply to, edit, hide, show and delete comments. Retrying the same create or delete after a lost response reuses its `Idempotency-Key`, so it never runs twice. The result goes in the cached lists with no refetch. After an error the comments are read again.
- `isOwnComment(platform, comment)` says whether the connected account wrote a comment.
- `commentKeys` is the query-key factory for the cached comments.
