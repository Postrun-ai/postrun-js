import * as z from 'zod';

import {
  zErrorCode,
  zErrorSource,
  zFieldError,
  zProblem,
} from './client/zod.gen';
import type { ErrorCode, FieldError } from './client/types.gen';

/**
 * The generated problem body, made tolerant: a newer API can send a `code` or a
 * `source` that this SDK version does not know, and what sits between the app and
 * the API can answer with fewer fields.
 */
const ProblemSchema = zProblem.partial().extend({
  code: z.string().optional(),
  source: zErrorSource.optional().catch(undefined),
  // RFC 9457 calls the occurrence id `instance`; our bodies emit it as
  // `request_id`. Tolerate both, preferring `request_id`.
  instance: z.string().optional(),
  // Parsed item by item, so an item with a code this SDK version does not know
  // drops out alone instead of failing the whole body.
  errors: z
    .array(z.unknown())
    .transform((items) =>
      items.flatMap((item) => zFieldError.safeParse(item).data ?? []),
    )
    .optional(),
});

export type PostrunProblem = z.infer<typeof ProblemSchema>;

/** A typed error thrown by the client on a failed request. */
export class PostrunError extends Error {
  readonly status: number;
  /** The machine-readable code to branch on (closed union), if the body had one. */
  readonly code?: ErrorCode;
  /**
   * A short, friendly line you can show your end user as-is (the API's
   * `display_error`). `message` is developer-grade and not meant for display.
   */
  readonly displayError?: string;
  /** The request id for support/debugging (our `request_id`, or RFC `instance`). */
  readonly request_id?: string;
  /** Per-field validation problems on a 422, surfaced for convenience. */
  readonly fieldErrors: FieldError[];
  readonly problem?: PostrunProblem;

  constructor(status: number, rawProblem?: unknown) {
    const problem = ProblemSchema.safeParse(rawProblem).data;
    super(problem?.detail ?? problem?.title ?? `Postrun API error (${status})`);
    this.name = 'PostrunError';
    this.status = status;
    // Re-validate the body's `code` against the generated closed set so the field
    // is the typed union, not a bare string — an unknown code stays `undefined`
    // (no swallowed surprise) rather than being cast in.
    this.code = zErrorCode.safeParse(problem?.code).data;
    this.displayError = problem?.display_error;
    this.request_id = problem?.request_id ?? problem?.instance;
    this.fieldErrors = problem?.errors ?? [];
    this.problem = problem;
  }
}

/**
 * The request never got a response from Postrun: the device is offline, DNS or
 * TLS failed, or the connection dropped. There is no status and no problem body,
 * so this is deliberately not a {@link PostrunError}. `cause` is the original
 * error. Check `instanceof PostrunNetworkError` to tell the user they're offline.
 */
export class PostrunNetworkError extends Error {
  constructor(options: { cause: unknown }) {
    super("Couldn't reach Postrun. Check your connection and try again.", options);
    this.name = 'PostrunNetworkError';
  }
}
