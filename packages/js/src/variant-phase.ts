import type { PostVariant, PostVariantError } from './client/types.gen';

/**
 * Where a variant is in its life, from its `status` and its platform's own
 * `platform_status.state`, as one value to branch a label or a layout on.
 *
 * - `waiting`: a draft, or scheduled and not yet due.
 * - `publishing`: Postrun is publishing it now.
 * - `processing`: published, and the platform is still processing it, so a
 *   YouTube video can't be watched yet.
 * - `live`: published and on the platform.
 * - `unknown`: published, but Postrun no longer holds the platform's details of
 *   it, as after you disconnect a YouTube channel, so it can't say whether the
 *   post is still there.
 * - `deleted`: Postrun deleted it from the platform when you unpublished it.
 * - `removed`: it no longer exists on the platform, and Postrun did not
 *   remove it.
 * - `failed`: it did not publish, and `error` says why. `onPlatform` is true
 *   when the platform accepted the post and then rejected it or could not
 *   process it.
 * - `approval_required`: a YouTube video waits for the channel owner to
 *   approve it.
 * - `approval_rejected`: the channel owner rejected the YouTube video, and
 *   `error` says why. A new approval link asks the owner again.
 * - `approval_unanswered`: the channel owner did not approve the YouTube video
 *   before `schedule_at`, so it will not publish.
 */
export type PostVariantPhase =
  | { kind: 'waiting' }
  | { kind: 'publishing' }
  | { kind: 'processing' }
  | { kind: 'live' }
  | { kind: 'unknown' }
  | { kind: 'deleted' }
  | { kind: 'removed' }
  | { kind: 'failed'; error: PostVariantError | null; onPlatform: boolean }
  | { kind: 'approval_required' }
  | { kind: 'approval_rejected'; error: PostVariantError | null }
  | { kind: 'approval_unanswered'; error: PostVariantError | null };

/** The {@link PostVariantPhase} of a variant on a returned post. */
export function variantPhase(
  variant: Pick<PostVariant, 'status' | 'error' | 'result' | 'platform_status'>,
): PostVariantPhase {
  const state = variant.platform_status?.state;

  switch (variant.status) {
    case 'draft':
    case 'scheduled':
      return { kind: 'waiting' };
    case 'publishing':
      return { kind: 'publishing' };
    case 'approval_required':
      return { kind: 'approval_required' };
    case 'approval_rejected':
    case 'approval_unanswered':
      return { kind: variant.status, error: variant.error };
    case 'failed':
      return {
        kind: 'failed',
        error: variant.error,
        onPlatform: state === 'rejected' || state === 'failed',
      };
    case 'published':
      if (variant.result === null) return { kind: 'unknown' };

      switch (state) {
        case 'processing':
          return { kind: 'processing' };
        case 'unpublished':
          return { kind: 'deleted' };
        case 'removed':
          return { kind: 'removed' };
        default:
          return { kind: 'live' };
      }
  }
}
