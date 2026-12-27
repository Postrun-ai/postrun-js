---
"@postrun/js": major
"@postrun/react": major
---

A connect link connects up to 10 new accounts on each platform, and the approval popup is gone.

- Spec sync. A link from `connectionsConnect` connects up to 10 new platform accounts on each of its platforms, not one. Signing in again to an account the profile already has does not count, and a `pending` connection counts only once you choose its account with `connectionsSelect`. Each `networks[]` item of the `ConnectStatus` from `linksGetConnectStatus` has `account_limit_reached`: true once the link has connected its 10 on that platform, and then `connectable` is false.
- Spec sync. `ErrorCode` has `link_full` (409): the link already connected its 10 new accounts on the platform. `linksCreateConnectSession` returns it, and so does `connectionsSelect` when it chooses the account of a `pending` connection that the full link made. `link_used` now means only that a reconnect link already reconnected its connection, or that a sign-in or a reconnect on the link is still being saved. `linksCreateConnectSession` and `linksDisconnect` no longer return `link_expired`.
- Spec sync. `locale` is gone from the bodies of `connectionsConnect`, `connectionsReconnect` and `mediaCreateUploadLink`. Remove it from your calls.
- Removed with the approval popup: `opener_origin` from `CreateApprovalLinkBody` and `ApprovalLink`, and the `ApprovalLinkMessage` type with its `zApprovalLinkMessage` schema. To ask the channel owner, create the link with `approvalLinksCreate` and give the owner its `url`.
- `@postrun/js`: `openApprovalPopup` and `ApprovalPopupResult` are removed.
- `@postrun/react`: `useAskChannelOwner`, `AskChannelOwnerInput` and the `ApprovalPopupResult` re-export are removed. Use `useCreateApprovalLink` and give the owner the link's `url`. `ConnectErrorReason` has `link_full`, for a sign-in or an account choice that the full link refuses, and loses `link_expired`. On `link_full`, `reset()` makes a new link. A pick of an account that answers `conflict`, because another pick of the same connection is still running, ends in `connected_pending` instead of `error` `select_failed`: refetch your connections to see the result.
