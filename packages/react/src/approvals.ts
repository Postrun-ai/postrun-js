import { type QueryClient, useMutation } from '@tanstack/react-query';

import { approvalLinksCreate, openApprovalPopup } from '@postrun/js';
import type {
  ApprovalLinksListItemsData,
  ApprovalPopupResult,
  CreateApprovalLinkBody,
} from '@postrun/js';
import { approvalLinksListItemsOptions } from '@postrun/js/query';

import { usePostrun } from './context';
import { commentKeys, postKeys } from './keys';
import { usePostrunQuery } from './query';
import { useRequestKey } from './request-key';

/** Filters and paging for {@link useApprovalItems}. */
export type ApprovalItemsQuery = NonNullable<ApprovalLinksListItemsData['query']>;

/** What {@link useAskChannelOwner}'s `ask` sends. The hook sets
 * `opener_origin` to this page's origin. */
export type AskChannelOwnerInput = Omit<
  CreateApprovalLinkBody,
  'opener_origin' | 'dry_run'
>;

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
 * its `url` to the channel owner. To open it in a popup from a click, use
 * {@link useAskChannelOwner}. Retries work as in `useCreateComment`.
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

/**
 * Ask the channel owner to approve items in a popup. Call `ask` directly in the
 * click handler: it opens the popup at once, creates the approval link with this
 * page as `opener_origin`, and loads the link into the popup. `data` is the
 * {@link ApprovalPopupResult}: `decided` with the owner's first decision, or
 * `cancelled` when the popup closed or was blocked before one. `error` is set
 * when the link could not be created. Whatever the end, posts, comments,
 * comment writes and approval items are refetched. Disable the button while
 * `isPending`.
 */
export function useAskChannelOwner() {
  const { client, queryClient } = usePostrun();
  const send = useRequestKey();
  const { mutate, data, error, status, isPending, reset } = useMutation<
    ApprovalPopupResult,
    Error,
    Promise<ApprovalPopupResult>
  >(
    {
      mutationFn: (asking) => asking,
      onSettled: () => refreshApprovals(queryClient),
    },
    queryClient,
  );

  const ask = (input: AskChannelOwnerInput) => {
    const body = { ...input, opener_origin: window.location.origin };
    const link = send(['approval-link', body], async (key) => {
      const { data: created } = await approvalLinksCreate({
        client,
        headers: { 'Idempotency-Key': key },
        body,
      });
      return created;
    });
    mutate(openApprovalPopup(link));
  };

  return { ask, data, error, status, isPending, reset };
}
