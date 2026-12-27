import { defineConfig } from '@hey-api/openapi-ts';

/**
 * Hey API codegen. The published OpenAPI spec (`./openapi.json`, synced from the
 * Postrun API) is the single source of truth — types, the resource-style SDK,
 * and Zod validators are all generated from it, so the SDK can never drift.
 *
 * `pnpm generate` refreshes `src/client/**` from the spec. Everything else in
 * this package (client wiring, typed errors, compose helpers) is hand-written on
 * top of the generated layer.
 */
export default defineConfig({
  input: './openapi.json',
  output: {
    path: './src/client',
  },
  postProcess: ['prettier'],
  parser: {
    patch: {
      // The API declares JSON-encoded query params (`metadata`) as
      // `content: application/json`. Hey API ignores `content` on params and
      // defaults them to `style: form`, then emits a per-operation serializer
      // that overrides `serializeQuery` in `src/client.ts` and sends
      // `client=acme&n=3`, which the API drops (hey-api/hey-api#3526). Marking
      // them deepObject stops that emission, so `serializeQuery` writes the JSON.
      operations: (_method, _path, operation) => {
        for (const parameter of operation.parameters ?? []) {
          if ('content' in parameter && parameter.content?.['application/json']) {
            parameter.style = 'deepObject';
          }
        }
      },
    },
  },
  plugins: [
    '@hey-api/typescript',
    // The fetch client runtime is bundled into the generated output (self-
    // contained, no external runtime dependency). `throwOnError` makes every SDK
    // call throw on failure (so `data` is non-optional and there's no
    // `{ data, error }` to unwrap) — createPostrunClient maps the thrown error to
    // a typed PostrunError. The throw-based shape matches Stripe/OpenAI SDKs.
    {
      name: '@hey-api/client-fetch',
      throwOnError: true,
    },
    // SDK functions are tree-shakeable standalone functions (e.g. postsList,
    // profilesCreate) named from the spec's dot-namespaced operationIds.
    '@hey-api/sdk',
    // Runtime validators generated from the same schemas, exported via
    // `@postrun/js/schemas` for client-side validation before a request.
    // `dates.offset: true` → `z.iso.datetime({ offset: true })`: OpenAPI
    // `format: date-time` is RFC 3339, which ALLOWS timezone offsets, but Zod's
    // default `z.iso.datetime()` is UTC-`Z`-only and would FALSE-REJECT a valid
    // offset timestamp the API accepts. The API's datetime inputs all accept
    // offsets, so this keeps client-side validation == server-side. (Cross-field
    // refines OpenAPI can't express — e.g. conversion match-signal — are layered
    // back on in the hand-written `src/validation/` schemas.)
    {
      name: 'zod',
      dates: {
        offset: true,
      },
    },
    // TanStack Query options/mutations for EVERY operation (queryKey + queryFn,
    // mutationOptions). The paved FE path: a customer composes them with their own
    // `useQuery`/`useMutation` however they like — no hand-written per-endpoint
    // wrapper. They generate next to the SDK fns they call, so they share the one
    // configured client (the `auth: () => getToken()` Bearer). `@postrun/react`
    // re-exports them + adds the `usePostrunQuery` sugar that injects the client.
    // `tags` puts the operation's spec tag in every query key, so one
    // `invalidateQueries({ queryKey: [{ tags: ['Posts'] }] })` refreshes every
    // cached post read (lists, load-more lists, details) with no hand-kept keys.
    {
      name: '@tanstack/react-query',
      queryKeys: { tags: true },
      infiniteQueryKeys: { tags: true },
    },
  ],
});
