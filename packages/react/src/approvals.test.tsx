import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { ApprovalLink, ApprovalLinkMessage } from '@postrun/js';

import {
  useApprovalItems,
  useAskChannelOwner,
  useCreateApprovalLink,
} from './approvals';
import { testWrapper } from './test-utils';

const LINK: ApprovalLink = {
  object: 'approval_link',
  id: 'apl_1',
  connection_id: 'conn_1',
  url: 'https://postrun.ai/approve/apl_1',
  opener_origin: 'http://localhost:3000',
  items: [],
  created_at: '2026-12-27T09:00:00.000Z',
  dry_run: false,
};

const MESSAGE: ApprovalLinkMessage = {
  source: 'postrun:approval',
  approval_link_id: 'apl_1',
  decision: 'approve',
  items: [{ id: 'pv_1', outcome: 'approved', status: 'scheduled' }],
};

const ITEMS = { object: 'list', data: [], total: 0, has_more: false };

type FakePopup = { closed: boolean; location: { href: string }; close: () => void };
let popup: FakePopup;
let open: ReturnType<typeof vi.fn>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function serve(createLink: () => Response = () => json(LINK, 201)) {
  const reads: URL[] = [];
  const writes: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method === 'GET') {
        reads.push(new URL(request.url));
        return json(ITEMS);
      }
      writes.push(request.clone());
      return createLink();
    }),
  );
  return { reads, writes };
}

function decide(data: unknown, origin = 'https://postrun.ai') {
  const event = new MessageEvent('message', { data, origin });
  Object.defineProperty(event, 'source', { value: popup });
  window.dispatchEvent(event);
}

beforeEach(() => {
  popup = {
    closed: false,
    location: { href: '' },
    close: vi.fn(() => {
      popup.closed = true;
    }),
  };
  open = vi.fn(() => popup);
  vi.spyOn(window, 'open').mockImplementation(open);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderAsk() {
  return renderHook(
    () => ({ owner: useAskChannelOwner(), items: useApprovalItems() }),
    { wrapper: testWrapper() },
  );
}

test('ask opens the popup in the click, then loads a link made for this page', async () => {
  const { reads, writes } = serve();
  const { result } = renderAsk();
  await waitFor(() => expect(result.current.items.isSuccess).toBe(true));

  act(() => result.current.owner.ask({ item_ids: ['pv_1'] }));

  expect(open).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(popup.location.href).toBe(LINK.url));
  expect(new URL(writes[0]!.url).pathname).toMatch(/\/approval-links$/);
  expect(writes[0]!.headers.get('Idempotency-Key')).toBeTruthy();
  expect(await writes[0]!.json()).toEqual({
    item_ids: ['pv_1'],
    opener_origin: window.location.origin,
  });

  act(() => decide(MESSAGE));

  await waitFor(() =>
    expect(result.current.owner.data).toEqual({
      status: 'decided',
      message: MESSAGE,
    }),
  );
  await waitFor(() => expect(reads).toHaveLength(2));
});

test('a message from another origin does not count, and closing is cancelled', async () => {
  const { reads } = serve();
  const { result } = renderAsk();
  await waitFor(() => expect(result.current.items.isSuccess).toBe(true));

  act(() => result.current.owner.ask({ item_ids: ['pv_1'] }));
  await waitFor(() => expect(popup.location.href).toBe(LINK.url));
  act(() => decide(MESSAGE, 'https://evil.example'));
  popup.closed = true;

  await waitFor(() =>
    expect(result.current.owner.data).toEqual({ status: 'cancelled' }),
  );
  await waitFor(() => expect(reads).toHaveLength(2));
});

test('a link the API refuses closes the popup and sets error', async () => {
  serve(() =>
    json({ status: 422, code: 'validation_failed', title: 'Invalid' }, 422),
  );
  const { result } = renderAsk();

  act(() => result.current.owner.ask({ item_ids: ['pv_1'] }));

  await waitFor(() => expect(result.current.owner.error).toBeTruthy());
  expect(popup.close).toHaveBeenCalled();
  expect(result.current.owner.data).toBeUndefined();
});

test('useApprovalItems forwards its filters', async () => {
  const { reads } = serve();
  const { result } = renderHook(
    () =>
      useApprovalItems({
        connection_id: 'conn_1',
        status: ['approval_required', 'approval_rejected'],
      }),
    { wrapper: testWrapper() },
  );

  await waitFor(() => expect(result.current.data).toEqual(ITEMS));
  expect(reads[0]!.pathname).toMatch(/\/approval-items$/);
  expect(reads[0]!.searchParams.get('connection_id')).toBe('conn_1');
  expect(reads[0]!.searchParams.getAll('status')).toEqual([
    'approval_required',
    'approval_rejected',
  ]);
});

test('useCreateApprovalLink returns the link and refetches the waiting items', async () => {
  const { reads } = serve();
  const { result } = renderHook(
    () => ({ create: useCreateApprovalLink(), items: useApprovalItems() }),
    { wrapper: testWrapper() },
  );
  await waitFor(() => expect(result.current.items.isSuccess).toBe(true));

  const link = await act(() =>
    result.current.create.mutateAsync({ item_ids: ['pv_1'] }),
  );

  expect(link).toEqual(LINK);
  await waitFor(() => expect(reads).toHaveLength(2));
});
