import { type QueryClient, useMutation } from '@tanstack/react-query';

import { approvalLinksCreate } from '@postrun/js';
import type {
  ApprovalLinksListItemsData,
  CreateApprovalLinkBody,
} from '@postrun/js';
import { approvalLinksListItemsOptions } from '@postrun/js/query';

import { usePostrun } from './context';
import { commentKeys, postKeys } from './keys';
import { usePostrunQuery } from './query';
import { useRequestKey } from './request-key';

/** Filters and paging for {@link useApprovalItems}. */
export type ApprovalItemsQuery = NonNullable<ApprovalLinksListItemsData['query']>;

/** Refetch everything an owner's answer or a new approval link can change. */
export function refreshApprovals(queryClient: QueryClient) {
  return Promise.all(
    [
      postKeys.all,
      commentKeys.all,
      [{ _id: 'approvalLinksListItems' }],
      [{ _id: 'postsListCommentWrites' }],
      [{ _id: 'postsGetCommentWrite' }],
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/**
 * List the YouTube videos and comment writes that wait for the channel owner,
 * newest first. By default only `approval_required` items; pass `status` for
 * others, and `profile_id` or `connection_id` to narrow it.
 */
export function useApprovalItems(query?: ApprovalItemsQuery) {
  return usePostrunQuery((client) =>
    approvalLinksListItemsOptions({ client, query }),
  );
}

/**
 * Create an approval link for up to 50 items on one YouTube connection. Give
 * its `url` to the channel owner. Retries work as in `useCreateComment`.
 */
export function useCreateApprovalLink() {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  return useMutation(
    {
      mutationFn: (body: CreateApprovalLinkBody) =>
        send(['approval-link', body], async (key) => {
          const { data } = await approvalLinksCreate({
            client,
            headers: { 'Idempotency-Key': key },
            body,
          });
          return data;
        }),
      onSuccess: () => refreshApprovals(queryClient),
    },
    queryClient,
  );
}
