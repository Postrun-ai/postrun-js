import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { ApprovalLink } from '@postrun/js';

import { useApprovalItems, useCreateApprovalLink } from './approvals';
import { testWrapper } from './test-utils';

const LINK: ApprovalLink = {
  object: 'approval_link',
  id: 'apl_1',
  connection_id: 'conn_1',
  url: 'https://postrun.ai/approve/apl_1',
  items: [],
  created_at: '2026-12-27T09:00:00.000Z',
  dry_run: false,
};

const ITEMS = { object: 'list', data: [], total: 0, has_more: false };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function serve() {
  const reads: URL[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.method !== 'GET') return json(LINK, 201);
      reads.push(new URL(request.url));
      return json(ITEMS);
    }),
  );
  return { reads };
}

afterEach(() => {
  vi.unstubAllGlobals();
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
