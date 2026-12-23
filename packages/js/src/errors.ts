import * as z from 'zod';

import { zErrorCode, zFieldError } from './client/zod.gen';
import type { ErrorCode, FieldError } from './client/types.gen';

/**
 * The closed set of machine-readable Postrun error codes — DERIVED from the
 * generated `ErrorCode` component union (emitted from the API's `ErrorCodeSchema`
 * via the OpenAPI spec), never hand-listed. Branch on `PostrunError.code` and the
 * compiler narrows + autocompletes the exact set the API can return. Each member
 * documents itself at https://docs.postrun.ai/errors/<code>.
 */
export type PostrunErrorCode = ErrorCode;

/**
 * The RFC 9457 problem body the Postrun API returns on every transport error —
 * its `encodeProblem` emits `{ type, title, status, code, display_error, detail,
 * request_id?, errors? }`: the developer message in `detail`, the end-user line
 * in `display_error`.
 *
 * Modeled here with a tolerant Zod schema rather than DERIVED from the generated
 * types ON PURPOSE: the OpenAPI spec narrows `code` per-endpoint+status, so there
 * is no single generated "problem body" type to derive from — we parse the real
 * body here and surface the closed `code` union via `PostrunErrorCode`.
 */
const ProblemSchema = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().optional(),
  code: z.string().optional(),
  display_error: z.string().optional(),
  detail: z.string().optional(),
  // RFC 9457 calls the occurrence id `instance`; our bodies emit it as
  // `request_id`. Tolerate both, preferring `request_id`.
  request_id: z.string().optional(),
  instance: z.string().optional(),
  // Parsed item by item, so an item with a code this SDK version does not know
  // drops out alone instead of failing the whole body.
  errors: z
    .array(z.unknown())
    .transform((items) =>
      items.flatMap((item) => {
        const parsed = zFieldError.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      }),
    )
    .optional(),
});

export type PostrunProblem = z.infer<typeof ProblemSchema>;

/** One invalid field on a validation (422) failure — the contract's `FieldError`,
 * the same shape as a `POST /v1/posts/validate` issue. */
export type PostrunFieldError = FieldError;

/** A typed error thrown by the client on a failed request. */
export class PostrunError extends Error {
  readonly status: number;
  /** The machine-readable code to branch on (closed union), if the body had one. */
  readonly code?: PostrunErrorCode;
  /**
   * A short, friendly line you can show your end user as-is (the API's
   * `display_error`). `message` is developer-grade and not meant for display.
   */
  readonly displayError?: string;
  /** The request id for support/debugging (our `request_id`, or RFC `instance`). */
  readonly request_id?: string;
  /** Per-field validation problems on a 422, surfaced for convenience. */
  readonly fieldErrors: PostrunFieldError[];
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
