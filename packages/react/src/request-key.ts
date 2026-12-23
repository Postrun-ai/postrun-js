import { useRef } from 'react';

import { PostrunError } from '@postrun/js';

/** Statuses the API can answer before it looks at the `Idempotency-Key`, so an
 * earlier try with the same key may still have gone through. */
const ANSWERED_BEFORE_THE_KEY = [401, 403, 404, 429];

function isFinalRefusal(error: unknown): boolean {
  if (!(error instanceof PostrunError)) return false;
  // The API replays this 502 for its key: only a new key tries again.
  if (error.code === 'comment_failed') return true;
  return (
    error.status >= 400 &&
    error.status < 500 &&
    !ANSWERED_BEFORE_THE_KEY.includes(error.status) &&
    error.code !== 'idempotency_request_in_progress'
  );
}

/**
 * Sends a write with an `Idempotency-Key` that stays the same while the same
 * request is retried without a final answer, so a retry after a lost response
 * never runs the write twice.
 */
export function useRequestKey() {
  const unanswered = useRef(new Map<string, string>());

  return async function send<T>(
    request: unknown,
    write: (key: string) => Promise<T>,
  ): Promise<T> {
    const id = JSON.stringify(request);
    const key = unanswered.current.get(id) ?? crypto.randomUUID();
    unanswered.current.set(id, key);

    try {
      const result = await write(key);
      unanswered.current.delete(id);
      return result;
    } catch (error) {
      if (isFinalRefusal(error)) unanswered.current.delete(id);
      throw error;
    }
  };
}
