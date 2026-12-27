---
'@postrun/js': minor
'@postrun/react': minor
---

YouTube video uploads and comment changes wait for the channel owner, who answers on an approval link. The old post approval is gone.

- Spec sync. `PostVariantStatus` has `approval_required`, `approval_rejected` and `approval_unanswered`, and `PostStatus` has `approval_required` and `approval_not_met`. A variant carries `approved_at`. `ErrorCode` has `approval_rejected`, `approval_unanswered` and `approval_not_awaiting`.
- Spec sync. `approvalLinksListItems` (`GET /v1/approval-items`) lists the `ApprovalItem`s that wait for the owner. `approvalLinksCreate` (`POST /v1/approval-links`) takes 1 to 50 `item_ids` on one YouTube connection and returns an `ApprovalLink` with the hosted page's `url`. With `opener_origin` set, the page posts an `ApprovalLinkMessage` to the window that opened it after each decision of the owner.
- Spec sync. A comment create, edit or delete on a YouTube video returns a `StoredCommentWrite` (`object` `comment_write`) instead of the comment. `postsListCommentWrites`, `postsGetCommentWrite` and `postsWithdrawCommentWrite` read and withdraw comment writes. The webhook event `comment_write.completed` reports the end of one.
- Spec sync. `postsDeleteVariant` (`DELETE /v1/posts/{id}/variants/{variant_id}`) deletes a variant, and `postsEditVariant` changes a waiting YouTube video's `connection_id`, `media` and more of its `settings`.
- Removed with the old post approval: `postsApprove`, `postsReject`, `profilesSetRequiresApproval`, `PostApprovalStatus`, `Post.approval_status`, `Post.approval_decided_at`, `Profile.requires_approval`, the `approval_status` filter of `postsList` (and of `CalendarFilters` in `@postrun/react`), the `posts:approve` scope, the `approval_not_required` error code and the `post.approval_requested`, `post.approval_overdue` and `post.approved_late` webhook events.
- `@postrun/js`: `openApprovalPopup(link)` opens an approval link in a popup, in the click, and resolves `{ status: 'decided', message }` with the owner's first decision, or `{ status: 'cancelled' }`. It accepts only a message from the popup, from the origin of the link's `url`, in the `ApprovalLinkMessage` shape. `variantPhase` returns `approval_required`, `approval_rejected` and `approval_unanswered`.
- `@postrun/react`: `useApprovalItems`, `useCreateApprovalLink` and `useAskChannelOwner`, whose `ask({ item_ids })` creates the link with this page as `opener_origin` and opens it in a popup from the click. `useCommentWrites`, `useCommentWrite` and `useWithdrawCommentWrite`. On a YouTube video, `useCreateComment`, `useUpdateComment` and `useDeleteComment` return the comment write and leave the comment list unchanged.
