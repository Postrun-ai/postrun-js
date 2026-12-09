import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPostrunClient } from './client';
import { postsValidate, profilesCreate, profilesDelete } from './client/sdk.gen';

/**
 * Opt-in: `postsValidate` against a running API reports each variant's limit
 * usage, counted by the server. Run with the local API up
 * (`pnpm --filter api dev`, port 3001) and a secret key for its account:
 *
 *   POSTRUN_E2E_API_URL=http://localhost:3001/v1 POSTRUN_E2E_SECRET_KEY=pr_… \
 *     pnpm --filter @postrun/js exec vitest run posts-validate.e2e
 */
const API_URL = process.env.POSTRUN_E2E_API_URL ?? '';
const SECRET_KEY = process.env.POSTRUN_E2E_SECRET_KEY ?? '';

describe.skipIf(!API_URL || !SECRET_KEY)('postsValidate reports usage', () => {
  const client = createPostrunClient({
    baseUrl: API_URL,
    getToken: () => SECRET_KEY,
  });
  let profileId = '';

  beforeAll(async () => {
    const { data } = await profilesCreate({
      client,
      body: { name: 'SDK usage e2e' },
    });
    profileId = data.id;
  });

  afterAll(async () => {
    if (profileId) {
      await profilesDelete({ client, path: { id: profileId } });
    }
  });

  it('counts an X body the way X does, against the long-form ceiling with no account', async () => {
    const { data } = await postsValidate({
      client,
      body: {
        profile_id: profileId,
        variants: [
          {
            platform: 'x',
            body: 'Launch 🚀 https://postrun.ai/blog/launch-day-notes',
          },
        ],
      },
    });

    expect(data.variants).toEqual([
      {
        index: 0,
        platform: 'x',
        post_type: 'text',
        usage: {
          body: { used: 33, max: 25000 },
          media: { used: 0, max: 20 },
        },
      },
    ]);
  });

  it('reports an Instagram caption over its tag cap with the matching issue', async () => {
    const hashtags = Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(' ');
    const { data } = await postsValidate({
      client,
      body: {
        profile_id: profileId,
        variants: [{ platform: 'instagram', body: hashtags }],
      },
    });

    expect(data.variants[0]).toMatchObject({
      platform: 'instagram',
      usage: { hashtags: { used: 31, max: 30 } },
    });
    expect(data.issues).toContainEqual(
      expect.objectContaining({ code: 'tag_limit_exceeded', path: ['body'] }),
    );
  });
});
