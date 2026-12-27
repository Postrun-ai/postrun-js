import { type QueryClient, useMutation } from '@tanstack/react-query';

import { approvalLinksCreate } from '@postrun/js';
import type { CreateApprovalLinkBody } from '@postrun/js';

import { usePostrun } from './context';
import { useRequestKey } from './request-key';

/** Refetch everything an owner's answer or a new approval link can change. */
export function refreshApprovals(queryClient: QueryClient) {
  return Promise.all(
    ['Posts', 'Comments', 'Approval links'].map((tag) =>
      queryClient.invalidateQueries({ queryKey: [{ tags: [tag] }] }),
    ),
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
