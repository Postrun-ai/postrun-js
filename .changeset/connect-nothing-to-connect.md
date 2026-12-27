---
"@postrun/js": minor
"@postrun/react": minor
---

- `@postrun/js`: `linksDiscardPending` (`POST /v1/links/{id}/connect/discard`) deletes the pending connection a link's own sign-in created. `linksDiscardPendingMutation` is its TanStack Query builder.
- `@postrun/react`: when a new sign-in on a network with a picker (Facebook Pages, some YouTube logins) finds no account left to connect, `useConnect` and `<Connect>` now delete the half-made connection and end in `{ phase: 'error', reason: 'nothing_to_connect' }`, so `onError('nothing_to_connect')` fires. Before, they ended in `connected_pending` and left a connection nobody could finish. Show "No new Pages, channels or accounts to connect for this login."
  - If a pick of that connection is still running, the attempt ends in `connected_pending` as before.
  - If deleting it fails, the attempt ends in `select_failed`.
  - `useReconnect` never deletes: a reconnect that finds no account still ends in `connected_pending`.
- `@postrun/react`: `ConnectErrorReason` gains `nothing_to_connect`. A `switch` over it with no `default` needs the new case.
