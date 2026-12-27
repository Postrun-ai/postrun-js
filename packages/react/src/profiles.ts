import { useMutation } from '@tanstack/react-query';

import { profilesCreate, profilesDelete, profilesUpdate } from '@postrun/js';
import type {
  CreateProfileInput,
  ListProfilesQuery,
  UpdateProfileInput,
} from '@postrun/js';
import {
  profilesGetQueryKey,
  profilesListInfiniteOptions,
  profilesListQueryKey,
} from '@postrun/js/query';

import { usePostrun } from './context';
import { useInfiniteList } from './infinite-list';

/**
 * List profiles with append-style ("load more") pagination. Returns
 * `{ items, loadMore, hasMore, isLoading, isLoadingMore, total }`: render
 * `items`, call `loadMore()` while `hasMore`. `pageSize` defaults to 20. Filters
 * match `profilesListOptions` minus paging, which the hook owns. Shares list-cache
 * invalidation with the other profile hooks.
 */
export function useProfilesInfinite(
  filters?: Omit<ListProfilesQuery, 'limit' | 'offset'>,
  options?: { pageSize?: number },
) {
  const { client } = usePostrun();
  return useInfiniteList(profilesListInfiniteOptions({ client, query: filters }), {
    pageSize: options?.pageSize,
  });
}

/** Create a profile; on success the profile lists are refetched. */
export function useCreateProfile() {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async (body: CreateProfileInput) =>
        (await profilesCreate({ client, body })).data,
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: profilesListQueryKey({ client }),
        }),
    },
    queryClient,
  );
}

/** Update a profile by id; on success the lists and that profile are refreshed. */
export function useUpdateProfile() {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async ({ id, ...body }: { id: string } & UpdateProfileInput) =>
        (await profilesUpdate({ client, path: { id }, body })).data,
      onSuccess: (_result, { id }) => {
        queryClient.invalidateQueries({
          queryKey: profilesListQueryKey({ client }),
        });
        queryClient.invalidateQueries({
          queryKey: profilesGetQueryKey({ client, path: { id } }),
        });
      },
    },
    queryClient,
  );
}

/** Delete a profile by id; on success the lists refresh and its detail is dropped. */
export function useDeleteProfile() {
  const { client, queryClient } = usePostrun();
  return useMutation(
    {
      mutationFn: async (id: string) =>
        (await profilesDelete({ client, path: { id } })).data,
      onSuccess: (_result, id) => {
        queryClient.invalidateQueries({
          queryKey: profilesListQueryKey({ client }),
        });
        queryClient.removeQueries({
          queryKey: profilesGetQueryKey({ client, path: { id } }),
        });
      },
    },
    queryClient,
  );
}
