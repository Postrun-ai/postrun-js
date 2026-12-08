/**
 * A failed direct-to-storage (multipart) upload. `cause` carries the underlying
 * Uppy or API error so callers can inspect the real reason; `message` is a short
 * human summary. Thrown by {@link uploadFile} on a hard upload failure (one or
 * more parts could not be uploaded, or `complete` failed). A request that got no
 * response throws `PostrunNetworkError` instead.
 */
export class UploadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'UploadError';
  }
}
