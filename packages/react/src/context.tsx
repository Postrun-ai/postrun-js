import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import type { ReactNode } from 'react';

import { QueryClient } from '@tanstack/react-query';

import { createPostrunClient, PostrunError } from '@postrun/js';
import type { PostrunClient } from '@postrun/js';

/**
 * The value every hook and component reads from context: the typed SDK client
 * plus a private TanStack `QueryClient` that powers caching, dedup, and
 * revalidation. Hooks pass this `queryClient` explicitly to `useQuery` /
 * `useMutation`, so it stays fully isolated from any QueryClient the host app
 * runs of its own — no `QueryClientProvider` setup required from the customer.
 */
export interface PostrunContextValue {
  client: PostrunClient;
  queryClient: QueryClient;
}

/** The API refused the request, so sending it again changes nothing. */
export function isRefused(error: unknown): error is PostrunError {
  return (
    error instanceof PostrunError && error.status >= 400 && error.status < 500
  );
}

/** Asking again on a timer changes nothing either, unlike after a rate limit. */
export function isRefusedForGood(error: unknown): boolean {
  return isRefused(error) && error.status !== 429;
}

/**
 * Sensible defaults: treat data as fresh briefly to avoid refetch storms, and
 * show a refused request at once.
 */
function createDefaultQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failures, error) => failures < 3 && !isRefused(error),
      },
    },
  });
}

const PostrunContext = createContext<PostrunContextValue | null>(null);
PostrunContext.displayName = 'PostrunContext';

export interface PostrunProviderProps {
  /**
   * Returns a short-lived scoped token. The host app's backend mints it from a
   * secret `pr_` key (`POST /v1/tokens`); the secret never reaches the browser.
   * The client caches the result and only re-fetches reactively on a `401`, so
   * this can be a trivial "fetch a token from my backend".
   */
  getToken: () => string | Promise<string>;
  /** Override the API base URL (defaults to the production gateway). */
  baseUrl?: string;
  /**
   * Bring your own TanStack `QueryClient` (advanced: shared DevTools, custom
   * defaults, tests). Omit it and a private, isolated one is created for you,
   * which never repeats a read that the API refused with a 4xx.
   */
  queryClient?: QueryClient;
  children: ReactNode;
}

export function PostrunProvider({
  getToken,
  baseUrl,
  queryClient,
  children,
}: PostrunProviderProps) {
  // Keep the latest `getToken` in a ref so the client can always call the
  // freshest closure WITHOUT being rebuilt when callers pass a new arrow each
  // render (the common case). The client is constructed once per `baseUrl`.
  const getTokenRef = useRef(getToken);
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  const client = useMemo(
    () =>
      createPostrunClient({ getToken: () => getTokenRef.current(), baseUrl }),
    [baseUrl],
  );

  const resolvedQueryClient = useMemo(
    () => queryClient ?? createDefaultQueryClient(),
    [queryClient],
  );

  useEffect(() => {
    resolvedQueryClient.mount();
    return () => resolvedQueryClient.unmount();
  }, [resolvedQueryClient]);

  const value = useMemo<PostrunContextValue>(
    () => ({ client, queryClient: resolvedQueryClient }),
    [client, resolvedQueryClient],
  );

  return createElement(PostrunContext.Provider, { value }, children);
}

/** Access the configured Postrun client. Throws if used outside a provider. */
export function usePostrun(): PostrunContextValue {
  const value = useContext(PostrunContext);

  if (value === null) {
    throw new Error('usePostrun must be used within a <PostrunProvider>.');
  }

  return value;
}
