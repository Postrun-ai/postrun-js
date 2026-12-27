---
'@postrun/js': minor
'@postrun/react': minor
---

The approval popup is gone. Create an approval link and give the channel owner its `url`.

- `@postrun/js`: `openApprovalPopup` and `ApprovalPopupResult` are removed.
- `@postrun/react`: `useAskChannelOwner` and `AskChannelOwnerInput` are removed, and so is the re-exported `ApprovalPopupResult`. Use `useCreateApprovalLink`: it returns the `ApprovalLink`, whose `url` you open or send to the owner.
