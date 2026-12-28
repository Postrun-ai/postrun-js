import Uppy from '@uppy/core';
import AwsS3 from '@uppy/aws-s3';
import * as z from 'zod';

import type { PostrunClient } from '../client';
import {
  mediaComplete,
  mediaListParts,
  mediaSignPart,
} from '../client/sdk.gen';
import type { MediaCreateResponse } from '../client/types.gen';
import { PostrunNetworkError } from '../errors';
import { listedPartsToS3, s3PartsToComplete } from './casing';
import { UploadError } from './upload-error';

/**
 * The multipart session the create response carries on its `upload` field — the
 * cached `{ upload_id, key, part_size, expires_at }` Uppy's `createMultipartUpload`
 * returns without a second HTTP call. Derived from the contract, never declared.
 */
export type MultipartSession = NonNullable<MediaCreateResponse['upload']>;

export interface UploadFileOptions {
  /** The media id the create call returned — binds the multipart sub-endpoints. */
  mediaId: string;
  /** The cached `upload` session from the create response (`upload_id`/`key`/…). */
  session: MultipartSession;
  /** The typed client the sub-endpoint calls go through (auth + base URL). */
  client: PostrunClient;
  /** Fraction uploaded, 0..1, as bytes flow; called once with 1 on success. */
  onProgress?: (fraction: number) => void;
  /**
   * Stop sending bytes. The server upload stays open, so a later call can still
   * finish it; call `mediaAbort` to discard it.
   */
  signal?: AbortSignal;
}

/**
 * Upload ONE file's bytes to R2 with a resilient, resumable multipart upload,
 * driving `@uppy/aws-s3` headless (no DOM). Uppy owns the bug-prone mechanics —
 * fixed-size chunking, parallel parts, per-part retry, resume via `listParts`,
 * and progress — wired to OUR signing endpoints (`createMultipartUpload` returns
 * the cached create-response session, so there's no extra round-trip to start).
 *
 * Resolves when the upload is fully assembled on R2 (the object then settles
 * through the same probe/transform pipeline a `source_url` import does). Throws
 * {@link PostrunNetworkError} when a request got no response, {@link UploadError}
 * on any other hard failure, or a `DOMException('AbortError')` when `signal` fires.
 * It never aborts the upload on the server: after a failure or an abort the media
 * asset keeps its upload until you call `mediaAbort` or it expires.
 */
export async function uploadFile(
  file: Blob,
  options: UploadFileOptions,
): Promise<void> {
  const { mediaId, session, client, onProgress, signal } = options;

  if (signal?.aborted) {
    throw new DOMException('Upload aborted', 'AbortError');
  }

  const uppy = new Uppy({ autoProceed: false }).use(AwsS3, {
    // Every file is one resumable multipart upload — no size-threshold split, so
    // the path is uniform and a tiny file is just a 1-part upload (PLAN §2). The
    // literal `true` (not a `() => true`) selects Uppy's always-multipart variant.
    shouldUseMultipart: true,
    // Pin Uppy's chunk size to the server's part size — every part except the
    // last MUST be exactly this (an R2 requirement the session encodes).
    getChunkSize: () => session.part_size,

    // Start: hand back the cached session from the create response — NO HTTP.
    createMultipartUpload: () => ({
      uploadId: session.upload_id,
      key: session.key,
    }),

    // Sign one part → POST /media/{id}/multipart/sign. The sub-endpoint reads the
    // upload id from the asset row, so the body carries only the part number.
    signPart: async (_file, { partNumber }) => {
      const { data } = await mediaSignPart({
        client,
        path: { id: mediaId },
        body: { part_number: partNumber },
      });
      return { url: data.url };
    },

    // Resume: GET /media/{id}/multipart/parts → map snake_case → S3 PascalCase so
    // Uppy skips the parts R2 already holds after a dropped connection.
    listParts: async () => {
      const { data } = await mediaListParts({
        client,
        path: { id: mediaId },
      });
      return listedPartsToS3(data.parts);
    },

    // Finish: map Uppy's S3 parts → snake_case → POST /media/{id}/multipart/complete.
    completeMultipartUpload: async (_file, { parts }) => {
      await mediaComplete({
        client,
        path: { id: mediaId },
        body: { parts: s3PartsToComplete(parts) },
      });
      return {};
    },

    // Uppy calls this on every hard failure (without handling its rejection,
    // @uppy/aws-s3 HTTPCommunicationQueue#uploadFile) and on cancelAll/destroy.
    // Ending the server upload is the caller's call, through `mediaAbort`.
    abortMultipartUpload: async () => {},
  });

  // Uppy's `progress` event is the overall 0–100 across all parts of the queue
  // (one file here) — forward it as a 0..1 fraction.
  uppy.on('progress', (percent) => onProgress?.(percent / 100));

  // `result.failed[].error` keeps only the message; the error itself arrives here.
  let uploadError: unknown;
  uppy.on('upload-error', (_file, error) => {
    uploadError = error;
  });

  const onAbort = () => {
    uppy.cancelAll();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    uppy.addFile({ name: fileName(file), type: file.type, data: file });
    const result = await uppy.upload();

    if (signal?.aborted) {
      throw new DOMException('Upload aborted', 'AbortError');
    }

    const failed = result?.failed ?? [];
    if (failed.length > 0) {
      throw uploadFailure(uploadError ?? failed[0]?.error);
    }

    onProgress?.(1);
  } finally {
    signal?.removeEventListener('abort', onAbort);
    uppy.destroy();
  }
}

/** Uppy's part PUT rejects with `source` = the XHR; status 0 means no response. */
const NoResponse = z.object({ source: z.object({ status: z.literal(0) }) });

function uploadFailure(cause: unknown): Error {
  if (cause instanceof PostrunNetworkError) {
    return cause;
  }
  if (NoResponse.safeParse(cause).success) {
    return new PostrunNetworkError({ cause });
  }
  return new UploadError('Multipart upload failed.', { cause });
}

/** Uppy needs a file name; a bare `Blob` has none, so fall back to a stable one. */
function fileName(file: Blob): string {
  return file instanceof File ? file.name : 'upload';
}
