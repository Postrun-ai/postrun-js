---
'@postrun/react': minor
'@postrun/js': patch
---

The profile, connection and TikTok creator info hooks now read through the generated TanStack Query options, so they share one cache with `profilesListOptions`, `connectionsGetOptions` and the rest.

- `profileKeys`, `connectionKeys` and `tiktokKeys` are gone. Use the generated keys, such as `profilesListQueryKey({ client })`, with the `client` from `usePostrun()`.
- `usePostrunQuery` types `error` as `Error`, which is what the client throws. It was typed as the response body.
- These hooks cancel their request when the last component that uses it unmounts.
