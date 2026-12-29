import { useId } from 'react';

import {
  type QueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
  useMutation,
  useQuery,
} from '@tanstack/react-query';

import type { PostrunClient } from '@postrun/js';

import { usePostrun } from './context';
import { sendWithKey } from './request-key';

export const NEVER_BY_ITSELF = {
  networkMode: 'always',
  retry: false,
} as const;

/**
 * The paved FE path over the generated TanStack Query options. Pass a factory
 * that receives the configured client and returns one of the generated `*Options`
 * (e.g. `postsGetAnalyticsOptions`); the provider's client (Bearer via
 * `getToken`) and its isolated `QueryClient` are injected, so auth + caching just
 * work — no global client, no `<QueryClientProvider>` from the host app.
 *
 *   const q = usePostrunQuery((client) =>
 *     postsGetAnalyticsOptions({ client, path: { id: postId } }),
 *   );
 *
 * Equivalent to the raw two-liner — `const { client, queryClient } = usePostrun();
 * useQuery(postsGetAnalyticsOptions({ client, ... }), queryClient)` — which a
 * customer can always write themselves; this is just sugar.
 */
export function usePostrunQuery<
  TQueryFnData,
  TData,
  TQueryKey extends QueryKey,
>(
  // Hey API types the error as the response body, but the client throws a
  // `PostrunError`, so the generated error type is dropped here.
  optionsFactory: (
    client: PostrunClient,
  ) => UseQueryOptions<TQueryFnData, any, TData, TQueryKey>,
): UseQueryResult<TData, Error> {
  const { client, queryClient } = usePostrun();

  return useQuery(optionsFactory(client), queryClient);
}

const OTHER_TAGS_CHANGED_BY = new Map<unknown, string[]>([
  ['Approval links', ['Posts', 'Comment writes']],
  ['Posts', ['Approval links']],
  ['Comments', ['Comment writes', 'Approval links']],
  ['Comment writes', ['Approval links']],
  ['Connections', ['Posts', 'Comment writes', 'Approval links']],
  ['Media', ['Posts']],
  ['Links', ['Connections', 'Posts', 'Comment writes', 'Approval links']],
  ['Profiles', ['Connections', 'Posts', 'Approval links', 'Media']],
]);

export function refetchAfterWrite(queryClient: QueryClient, tag: unknown) {
  return Promise.all(
    [tag, ...(OTHER_TAGS_CHANGED_BY.get(tag) ?? [])].map((changed) =>
      queryClient.invalidateQueries({ queryKey: [{ tags: [changed] }] }),
    ),
  );
}

const isCommentWrite = (result: unknown): boolean =>
  typeof result === 'object' &&
  result !== null &&
  'object' in result &&
  result.object === 'comment_write';

/**
 * The mutation counterpart. Pass a factory that returns a generated `*Mutation`.
 * The configured client and `QueryClient` are injected the same way.
 *
 *   const update = usePostrunMutation((client) => postsUpdateMutation({ client }));
 *   update.mutate({
 *     path: { id: postId },
 *     body: { variants: [{ id: variantId, publish: 'now' }] },
 *   });
 *
 * - Calling `mutate` again with the same input is a safe retry, also from
 *   another component or after a dialog closed and opened: a try that got no
 *   final answer is sent again with the same `Idempotency-Key`. To send the
 *   same input as a new write instead, pass your own key in the `headers` of
 *   `mutate`: `headers` given to the generated `*Mutation` are not sent. While
 *   a write is running, the same input again (a double click) joins it.
 * - Offline, a write fails at once with a `PostrunNetworkError`. It is never sent
 *   later or again by itself, also when your `queryClient` retries mutations.
 * - The cached reads that the write can change are refetched: after a post
 *   write, every cached post and post list. A write succeeds once the reads on
 *   screen are fresh, so the page never shows the old data again. A write that
 *   failed refetches them too, because it may have been applied before its
 *   response was lost.
 * - `error` is what the client throws: a `PostrunError` with a typed `code`, or
 *   a `PostrunNetworkError`.
 */
export function usePostrunMutation<
  TData,
  TVariables extends { path?: unknown; headers?: object },
  TContext,
>(
  // Hey API types the error as the response body, as in `usePostrunQuery`.
  optionsFactory: (
    client: PostrunClient,
  ) => UseMutationOptions<TData, any, TVariables, TContext>,
): UseMutationResult<TData, Error, TVariables, TContext> {
  const { client, queryClient } = usePostrun();
  const componentId = useId();
  const options = optionsFactory(client);
  const { mutationFn, meta, onError } = options;
  const operation = String(meta?.operation ?? componentId);

  return useMutation(
    {
      ...NEVER_BY_ITSELF,
      ...options,
      mutationFn:
        mutationFn &&
        ((variables, context) => {
          const { headers: own = {} } = variables;
          const headers = Object.fromEntries(
            own instanceof Headers || Array.isArray(own)
              ? new Headers(own)
              : Object.entries(own).filter(([, value]) => value !== undefined),
          );
          return sendWithKey(
            queryClient,
            [operation, { ...variables, headers }],
            async (key) => {
              const result = await mutationFn(
                { ...variables, headers: { 'idempotency-key': key, ...headers } },
                context,
              );
              await refetchAfterWrite(
                queryClient,
                isCommentWrite(result) ? 'Comment writes' : meta?.tag,
              );
              return result;
            },
            meta?.method === 'patch' ? [operation, variables.path] : undefined,
          );
        }),
      onError: (...failed) => {
        void refetchAfterWrite(queryClient, meta?.tag);
        return onError?.(...failed);
      },
    },
    queryClient,
  );
}
