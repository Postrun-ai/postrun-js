# postrun-js

Official JavaScript SDK + React hooks/components for the [Postrun API](https://postrun.ai) —
the social posting API for apps and AI agents.

Build a full social-scheduling UI (a Hootsuite-style app) directly against Postrun,
**without standing up your own backend** beyond minting a scoped token.

## Packages

| Package | What it is |
| --- | --- |
| [`@postrun/js`](./packages/js) | Typed HTTP client + client-side validation, generated from the public OpenAPI spec |
| [`@postrun/react`](./packages/react) | `<PostrunProvider>` + generated TanStack Query builders for every endpoint (`postsListOptions`, `postsDeleteMutation`, `postsGetQueryKey`, …) + hooks where they add behaviour (`useConnect`, `useMediaUpload`, `usePostsInfinite`, …) + a few domain-aware components |

## Philosophy

- **Generated first; you render.** Every read and write is a TanStack Query
  builder generated from the spec. Orchestration a generator cannot write (the
  OAuth dance, upload→process→poll, live polling) ships as hooks. The
  presentation is yours.
- **Components only where we carry domain knowledge** you shouldn't reproduce —
  real platform brand marks, the connect flow, the media pipeline. No giant
  composer, no opinionated calendar. That's your product.
- **The contract is the source of truth.** Types and validators are generated
  from `https://api.postrun.ai/v1/openapi.json`, so the SDK can't drift.

## Develop

```bash
pnpm install
pnpm build       # turbo build, all packages
pnpm typecheck
pnpm test

# After syncing packages/js/openapi.json from the API, regenerate the client:
pnpm generate
# Fail if the SDK's spec differs from an API spec file:
pnpm --filter @postrun/js spec:check ../../../postrun/apps/api/openapi.json
```

## License

[Apache-2.0](./LICENSE) — use, modify, and ship it freely in your own products,
with an explicit patent grant. The Postrun **name and marks** are trademarks (see
[NOTICE](./NOTICE)); the license covers the code, not the brand.
