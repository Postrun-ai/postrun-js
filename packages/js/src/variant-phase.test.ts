import { describe, expect, it } from 'vitest';

import type { PostVariant, PostVariantError } from './client/types.gen';
import { type PostVariantPhase, variantPhase } from './variant-phase';

type State = NonNullable<PostVariant['platform_status']>['state'];

const ERROR: PostVariantError = {
  code: 'youtube_video_rejected',
  message: 'duplicate',
  display_error: 'YouTube rejected this video.',
  retryable: false,
};

function variant(
  status: PostVariant['status'],
  state: State | null,
): Parameters<typeof variantPhase>[0] {
  return {
    status,
    result:
      status === 'published'
        ? {
            platform_post_id: 'vid_1',
            permalink: null,
            published_at: '2026-12-22T10:00:00Z',
          }
        : null,
    error:
      status === 'failed' || status === 'approval_rejected' ? ERROR : null,
    platform_status: state && {
      state,
      reason: null,
      updated_at: '2026-12-22T10:00:00Z',
    },
  };
}

const CASES: [PostVariant['status'], State | null, PostVariantPhase['kind']][] = [
  ['draft', null, 'waiting'],
  ['scheduled', null, 'waiting'],
  ['publishing', null, 'publishing'],
  ['published', null, 'live'],
  ['published', 'ready', 'live'],
  ['published', 'processing', 'processing'],
  ['published', 'unpublished', 'deleted'],
  ['published', 'removed', 'removed'],
  ['failed', null, 'failed'],
  ['failed', 'rejected', 'failed'],
  ['failed', 'failed', 'failed'],
  ['approval_required', null, 'approval_required'],
  ['approval_rejected', null, 'approval_rejected'],
  ['approval_unanswered', null, 'approval_unanswered'],
];

describe('variantPhase', () => {
  it.each(CASES)('%s with platform state %s is %s', (status, state, kind) => {
    expect(variantPhase(variant(status, state)).kind).toBe(kind);
  });

  it('is unknown once the platform’s details of a published post are deleted', () => {
    const forgotten = { ...variant('published', null), result: null };

    expect(variantPhase(forgotten).kind).toBe('unknown');
  });

  it('carries the error and says whether the platform refused the post', () => {
    expect(variantPhase(variant('failed', null))).toEqual({
      kind: 'failed',
      error: ERROR,
      onPlatform: false,
    });
    expect(variantPhase(variant('failed', 'rejected'))).toEqual({
      kind: 'failed',
      error: ERROR,
      onPlatform: true,
    });
  });

  it('carries why the channel owner rejected a video', () => {
    expect(variantPhase(variant('approval_rejected', null))).toEqual({
      kind: 'approval_rejected',
      error: ERROR,
    });
  });
});
