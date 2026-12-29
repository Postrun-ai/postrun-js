import { useInfiniteQuery } from '@tanstack/react-query';
import type {
  InfiniteData,
  QueryClient,
  QueryFunction,
  QueryKey,
  SkipToken,
  UseInfiniteQueryResult,
} from '@tanstack/react-query';

import { usePostrun } from './context';

/**
 * The offset-pagination envelope every Postrun list endpoint returns. The helper
 * only needs these fields; the concrete page type comes from the generated
 * options (e.g. `PostList`), which satisfies this structurally.
 */
interface PageEnvelope<TItem> {
  data: TItem[];
  total: number;
  offset: number;
  has_more: boolean;
}

/** A flattened, append-style ("load more") view over a paginated list endpoint. */
export interface InfiniteList<TItem> {
  /** Every item loaded so far, flattened across all fetched pages. */
  items: TItem[];
  /** Total items matching the filter (from the first page's envelope). */
  total: number;
  /** Fetch the next page and append it. No-op once `hasMore` is false. */
  loadMore: () => void;
  /** Whether another page exists beyond what's loaded. */
  hasMore: boolean;
  /** The first page is loading (no items yet). */
  isLoading: boolean;
  /** A `loadMore()` is in flight (items are already shown). */
  isLoadingMore: boolean;
  /** The last error, or null. Narrow with `instanceof PostrunError`. */
  error: Error | null;
  /** Refetch from the first page (re-runs every loaded page). */
  refetch: () => void;
}

interface ListRequest {
  path?: unknown;
  query?: object;
}

type OffsetPage<TRequest extends ListRequest> = {
  path: TRequest['path'];
  query: TRequest['query'] & { limit: number; offset: number };
};

/**
 * Turn any generated offset-paginated `*InfiniteOptions` into an append-style
 * `{ items, loadMore, hasMore, … }` surface, the "Load more" / infinite-scroll
 * shape a feed wants:
 *
 *   const { client } = usePostrun();
 *   const logs = useInfiniteList(logsListInfiniteOptions({ client }), {
 *     pageSize: 50,
 *   });
 *
 * Pass filters in the options' `query` and the page size as `pageSize`
 * (default 20). Each page sends its own `limit` and `offset`, so the cache key
 * is exactly the generated `*InfiniteQueryKey` for the filters you passed and
 * any code can address the list without knowing its page size. The next offset
 * is read from the envelope (`offset + data.length`). The generated error type
 * is the response body, but the client throws a `PostrunError`, so `error` is
 * typed `Error`.
 */
export function useInfiniteList<
  TPage extends PageEnvelope<unknown>,
  TQueryKey extends readonly [ListRequest],
>(
  options: {
    queryKey: TQueryKey;
    queryFn?:
      | QueryFunction<TPage, TQueryKey, OffsetPage<TQueryKey[0]>>
      | SkipToken;
  },
  { pageSize = 20 }: { pageSize?: number } = {},
): InfiniteList<TPage['data'][number]> {
  const { queryClient } = usePostrun();
  const [{ path, query: filters }] = options.queryKey;
  const page = (offset: number): OffsetPage<TQueryKey[0]> => ({
    path,
    query: { ...filters, limit: pageSize, offset },
  });

  const query = useInfiniteQuery(
    {
      select: loadedItems<TPage>,
      queryKey: options.queryKey,
      queryFn: options.queryFn,
      initialPageParam: page(0),
      getNextPageParam: (last: TPage) =>
        last.has_more ? page(last.offset + last.data.length) : undefined,
    },
    queryClient,
  );

  return {
    items: query.data?.items ?? NO_ITEMS,
    total: query.data?.total ?? 0,
    loadMore: () => loadNextPage(queryClient, options.queryKey, query),
    hasMore: query.hasNextPage,
    isLoading: query.isLoading,
    isLoadingMore: query.isFetchingNextPage,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
  };
}

export const NO_ITEMS: never[] = [];

export function loadedItems<TPage extends { data: unknown[]; total?: number }>({
  pages,
}: InfiniteData<TPage>) {
  return {
    items: pages.flatMap<TPage['data'][number]>((page) => page.data),
    total: pages[0]?.total,
  };
}

export function loadNextPage(
  queryClient: QueryClient,
  queryKey: QueryKey,
  query: Pick<UseInfiniteQueryResult, 'refetch' | 'fetchNextPage'>,
): void {
  // By default `fetchNextPage` cancels a refetch in progress, which would
  // drop the fresher pages it was about to bring.
  const now = queryClient.getQueryState(queryKey);
  const refetching =
    now?.fetchStatus === 'fetching' && !now.fetchMeta?.fetchMore;
  const settled = refetching
    ? query.refetch({ cancelRefetch: false })
    : Promise.resolve();
  void settled.then(() => query.fetchNextPage({ cancelRefetch: false }));
}
