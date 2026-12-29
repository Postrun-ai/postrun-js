import { hashKey, type QueryClient } from '@tanstack/react-query';

import { PostrunError } from '@postrun/js';

import { isRefused } from './context';

/** Statuses the API can answer before it looks at the `Idempotency-Key`, so an
 * earlier try with the same key may still have gone through. */
const ANSWERED_BEFORE_THE_KEY = [401, 403, 429];

function isFinalRefusal(error: unknown): boolean {
  // The API replays this 502 for its key: only a new key tries again.
  if (error instanceof PostrunError && error.code === 'comment_failed') {
    return true;
  }
  return (
    isRefused(error) &&
    !ANSWERED_BEFORE_THE_KEY.includes(error.status) &&
    error.code !== 'idempotency_request_in_progress'
  );
}

interface Attempt {
  sent: string;
  key: string;
  running?: Promise<any>;
}

const unansweredPerClient = new WeakMap<QueryClient, Map<string, Attempt>>();

/**
 * Sends a write with an `Idempotency-Key` that stays the same while the same
 * request is retried without a final answer, so a retry after a lost response
 * never runs the write twice. The same request sent while it is still running,
 * such as a double click, joins the running one. Both hold for every component
 * on the `queryClient`, so `request` starts with the operation it calls.
 */
export function sendWithKey<T>(
  queryClient: QueryClient,
  request: [operation: string, ...input: unknown[]],
  write: (key: string) => Promise<T>,
  latestPer: typeof request = request,
): Promise<T> {
  const unanswered = unansweredPerClient.get(queryClient) ?? new Map();
  unansweredPerClient.set(queryClient, unanswered);

  const id = hashKey(latestPer);
  const sent = hashKey(request);
  const last = unanswered.get(id);
  const attempt: Attempt =
    last?.sent === sent ? last : { sent, key: crypto.randomUUID() };
  unanswered.set(id, attempt);

  const forget = () => {
    if (unanswered.get(id) === attempt) unanswered.delete(id);
  };
  attempt.running ??= write(attempt.key).then(
    (result) => {
      forget();
      return result;
    },
    (error: unknown) => {
      attempt.running = undefined;
      if (isFinalRefusal(error)) forget();
      throw error;
    },
  );
  return attempt.running;
}
