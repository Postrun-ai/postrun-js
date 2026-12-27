import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { openApprovalPopup } from './approval-popup';
import type { ApprovalLinkMessage } from './client/types.gen';

const URL_ = 'https://postrun.ai/approve/apl_1';
const MESSAGE: ApprovalLinkMessage = {
  source: 'postrun:approval',
  approval_link_id: 'apl_1',
  decision: 'approve',
  items: [{ id: 'pv_1', outcome: 'approved', status: 'scheduled' }],
};

type FakePopup = { closed: boolean; location: { href: string }; close: () => void };

let popup: FakePopup;
let page: EventTarget & { open: ReturnType<typeof vi.fn> };

beforeEach(() => {
  vi.useFakeTimers();
  popup = {
    closed: false,
    location: { href: '' },
    close: vi.fn(() => {
      popup.closed = true;
    }),
  };
  page = Object.assign(new EventTarget(), { open: vi.fn(() => popup) });
  vi.stubGlobal('window', page);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function post(data: unknown, init: { origin?: string; source?: unknown } = {}) {
  const event = new MessageEvent('message', {
    data,
    origin: init.origin ?? 'https://postrun.ai',
  });
  Object.defineProperty(event, 'source', { value: init.source ?? popup });
  page.dispatchEvent(event);
}

async function opened(promise: Promise<unknown>) {
  await vi.advanceTimersByTimeAsync(0);
  return promise;
}

test('opens the popup before the link exists, then loads its url', async () => {
  let resolveLink!: (link: { url: string }) => void;
  const result = openApprovalPopup(
    new Promise((resolve) => {
      resolveLink = resolve;
    }),
  );

  expect(page.open).toHaveBeenCalledTimes(1);
  expect(popup.location.href).toBe('');

  resolveLink({ url: URL_ });
  await vi.advanceTimersByTimeAsync(0);
  expect(popup.location.href).toBe(URL_);

  post(MESSAGE);
  await expect(result).resolves.toEqual({ status: 'decided', message: MESSAGE });
});

test('ignores a message from another origin or another window', async () => {
  const result = openApprovalPopup({ url: URL_ });
  await opened(Promise.resolve());

  post(MESSAGE, { origin: 'https://evil.example' });
  post(MESSAGE, { source: {} });
  popup.closed = true;
  await vi.advanceTimersByTimeAsync(500);

  await expect(result).resolves.toEqual({ status: 'cancelled' });
});

test('ignores a message that is not an approval message', async () => {
  const result = openApprovalPopup({ url: URL_ });
  await opened(Promise.resolve());

  post({ ...MESSAGE, source: 'someone-else' });
  post({ ...MESSAGE, decision: 'maybe' });
  post(MESSAGE);

  await expect(result).resolves.toEqual({ status: 'decided', message: MESSAGE });
});

test('is cancelled when the popup closes without a decision', async () => {
  const result = openApprovalPopup({ url: URL_ });
  await opened(Promise.resolve());

  popup.closed = true;
  await vi.advanceTimersByTimeAsync(500);

  await expect(result).resolves.toEqual({ status: 'cancelled' });
});

test('is cancelled when the browser blocks the popup', async () => {
  page.open.mockReturnValue(null);

  await expect(openApprovalPopup({ url: URL_ })).resolves.toEqual({
    status: 'cancelled',
  });
});

test('closes the popup and rejects when the link cannot be created', async () => {
  const failure = new Error('validation_failed');

  await expect(openApprovalPopup(Promise.reject(failure))).rejects.toBe(failure);
  expect(popup.close).toHaveBeenCalled();
});
