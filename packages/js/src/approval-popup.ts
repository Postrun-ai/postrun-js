import type { ApprovalLinkMessage } from './client/types.gen';
import { zApprovalLinkMessage } from './client/zod.gen';

/** How an approval popup ended. `decided` carries the first decision the
 * channel owner made in it. `cancelled` means the popup closed, or the browser
 * blocked it, before any decision arrived. */
export type ApprovalPopupResult =
  | { status: 'decided'; message: ApprovalLinkMessage }
  | { status: 'cancelled' };

const CLOSED_POLL_MS = 500;

/**
 * Open an approval link in a popup and resolve with the channel owner's
 * decision. Call it directly in the click handler, with no `await` before it:
 * it opens the popup at once and loads the link's `url` into it when `link`
 * resolves, so the browser keeps the popup inside the user gesture. Create the
 * link with `opener_origin: window.location.origin`, or the page posts no
 * message.
 *
 *   button.onclick = async () => {
 *     const result = await openApprovalPopup(
 *       approvalLinksCreate({
 *         client,
 *         body: { item_ids: ids, opener_origin: window.location.origin },
 *       }).then(({ data }) => data),
 *     );
 *   };
 *
 * Only a message from the popup, sent from the origin of the link's `url`, in
 * the `ApprovalLinkMessage` shape, counts. Items the owner did not answer in
 * that decision keep waiting: list them with `GET /v1/approval-items`. When
 * `link` rejects, the popup closes and the promise rejects with that error.
 */
export async function openApprovalPopup(
  link: { url: string } | PromiseLike<{ url: string }>,
): Promise<ApprovalPopupResult> {
  const popup = window.open('', 'postrun-approval', 'popup,width=520,height=720');
  let url: string;

  try {
    ({ url } = await link);
  } catch (error) {
    popup?.close();
    throw error;
  }

  if (!popup) return { status: 'cancelled' };
  popup.location.href = url;
  const origin = new URL(url).origin;

  return new Promise((resolve) => {
    const finish = (result: ApprovalPopupResult) => {
      window.removeEventListener('message', onMessage);
      clearInterval(closedPoll);
      resolve(result);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== popup) return;
      const message = zApprovalLinkMessage.safeParse(event.data);
      if (message.success) finish({ status: 'decided', message: message.data });
    };
    const closedPoll = setInterval(() => {
      if (popup.closed) finish({ status: 'cancelled' });
    }, CLOSED_POLL_MS);

    window.addEventListener('message', onMessage);
  });
}
