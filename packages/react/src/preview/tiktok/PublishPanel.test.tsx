import type {
  FieldError,
  PostValidation,
  TikTokCreatorInfo,
  TikTokOptionsValue,
  TikTokPostUsage,
} from '@postrun/js';
import { defaultTikTokOptions } from '@postrun/js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TikTokPublishPanel } from './PublishPanel';

const creatorInfo: TikTokCreatorInfo = {
  creator: { nickname: 'Acme', username: 'acme', avatar_url: null },
  privacy_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
  interaction: { comment: true, duet: true, stitch: false },
  max_video_duration_sec: 600,
};

const usage: TikTokPostUsage = {
  body: { used: 5, max: 2200 },
  mentions: { used: 0, max: 30 },
  media: { used: 1, max: 1 },
};

/** The `POST /v1/posts/validate` answer for a one-variant TikTok post. */
function verdict(
  issues: FieldError[] = [],
  variantUsage: TikTokPostUsage = usage,
): PostValidation {
  return {
    object: 'validation',
    publishable: issues.length === 0,
    issues,
    variants: [
      { index: 0, platform: 'tiktok', post_type: 'video', usage: variantUsage },
    ],
  };
}

function issue(
  code: FieldError['code'],
  variantIndex = 0,
): FieldError {
  return {
    field: `variants.${variantIndex}.media`,
    code,
    detail: code,
    display_error: code,
  };
}

function renderPanel(
  options: TikTokOptionsValue,
  onPost = vi.fn(),
  extra: Partial<React.ComponentProps<typeof TikTokPublishPanel>> = {},
) {
  render(
    <TikTokPublishPanel
      postType="video"
      validation={{ data: verdict(), isPlaceholderData: false }}
      creatorInfo={creatorInfo}
      caption="hello"
      onCaptionChange={() => {}}
      options={options}
      onOptionsChange={() => {}}
      onPost={onPost}
      {...extra}
    />,
  );
  return onPost;
}

const ready: TikTokOptionsValue = {
  ...defaultTikTokOptions(),
  privacy_level: 'SELF_ONLY',
};

describe('<TikTokPublishPanel> — consent gate (#9) + readiness', () => {
  it('disables a photo Post until an audience is chosen', () => {
    renderPanel(defaultTikTokOptions(), vi.fn(), { postType: 'single_image' });
    const post = screen.getByRole('button', { name: 'Post' });
    expect(post.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/Choose who can view/)).toBeDefined();
  });

  it('a video has no audience control and is ready without one', () => {
    renderPanel(defaultTikTokOptions());
    expect(screen.queryByLabelText('Who can view this post')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('does NOT auto-post and only fires onPost on an explicit click', () => {
    const onPost = renderPanel(ready);
    expect(onPost).not.toHaveBeenCalled(); // nothing on render
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(onPost).toHaveBeenCalledTimes(1);
  });

  it('shows the processing notice (#10)', () => {
    renderPanel(ready);
    expect(screen.getByText(/may take a few minutes/)).toBeDefined();
  });

  it('shows the caption counter validate reported (#2)', () => {
    renderPanel(ready);
    expect(screen.getByText('5 / 2,200')).toBeDefined();
  });

  it.each([
    ['no media', issue('content_missing')],
    ['two videos', issue('media_multiple_videos')],
    ['a caption over its cap', issue('body_too_long')],
  ])('disables Post when validate refuses the variant for %s', (_label, refusal) => {
    renderPanel(ready, vi.fn(), {
      validation: { data: verdict([refusal]), isPlaceholderData: false },
    });
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('enables Post when only another variant has an issue', () => {
    const validation = { data: verdict([issue('content_missing', 1)]), isPlaceholderData: false };
    renderPanel(ready, vi.fn(), { validation });
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('shows no counter and disables Post before the first verdict', () => {
    renderPanel(ready, vi.fn(), { validation: { data: undefined, isPlaceholderData: false } });
    expect(screen.queryByText(/ \/ /)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('disables Post and marks the counter as re-checking once the content changed after a clean verdict', () => {
    renderPanel(ready, vi.fn(), {
      caption: 'a'.repeat(2201),
      validation: { data: verdict(), isPlaceholderData: true },
    });
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.queryByText('5 / 2,200')).toBeNull();
    expect(screen.getByText('5 / 2,200 · checking…')).toBeDefined();
  });

  it('does not mark the caption over its cap from an out-of-date verdict', () => {
    renderPanel(ready, vi.fn(), {
      validation: {
        data: verdict([issue('body_too_long')], {
          ...usage,
          body: { used: 2201, max: 2200 },
        }),
        isPlaceholderData: true,
      },
    });
    expect(
      screen.getByRole('textbox').getAttribute('aria-invalid'),
    ).toBe('false');
  });

  it('finds the TikTok entry wherever the SDK placed it, and ignores the other variants’ issues', () => {
    const tiktokSecond: PostValidation = {
      object: 'validation',
      publishable: false,
      issues: [issue('body_too_long', 0)],
      variants: [
        {
          index: 0,
          platform: 'x',
          post_type: 'text',
          usage: { body: { used: 281, max: 280 }, media: { used: 0, max: 4 } },
        },
        { index: 1, platform: 'tiktok', post_type: 'video', usage },
      ],
    };
    renderPanel(ready, vi.fn(), {
      validation: { data: tiktokSecond, isPlaceholderData: false },
    });
    expect(screen.getByText('5 / 2,200')).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('disables Post for an issue on the TikTok entry wherever it sits', () => {
    const tiktokSecond: PostValidation = {
      ...verdict(),
      publishable: false,
      issues: [issue('content_missing', 1)],
      variants: [{ index: 1, platform: 'tiktok', post_type: 'video', usage }],
    };
    renderPanel(ready, vi.fn(), {
      validation: { data: tiktokSecond, isPlaceholderData: false },
    });
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('disables Post when the verdict has no TikTok entry', () => {
    const xOnly: PostValidation = {
      ...verdict(),
      variants: [
        {
          index: 0,
          platform: 'x',
          post_type: 'text',
          usage: { body: { used: 5, max: 280 }, media: { used: 0, max: 4 } },
        },
      ],
    };
    renderPanel(ready, vi.fn(), {
      validation: { data: xOnly, isPlaceholderData: false },
    });
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('disables Post for branded content on a private (SELF_ONLY) photo', () => {
    renderPanel(
      {
        ...ready,
        privacy_level: 'SELF_ONLY',
        commercial_disclosure: true,
        branded_content: true,
      },
      vi.fn(),
      { postType: 'single_image' },
    );
    expect(
      screen.getByRole('button', { name: 'Post' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('shows the AIGC toggle on a photo post too', () => {
    renderPanel(ready, vi.fn(), { postType: 'carousel' });
    expect(screen.getByText('AI-generated content')).toBeDefined();
  });
});

describe('<TikTokPublishPanel> — declaration (#8) switches with branded content', () => {
  it('shows only the Music Usage Confirmation by default', () => {
    renderPanel(ready);
    expect(screen.getByText('Music Usage Confirmation')).toBeDefined();
    expect(screen.queryByText('Branded Content Policy')).toBeNull();
  });

  it('adds the Branded Content Policy when branded content is disclosed', () => {
    renderPanel({
      ...ready,
      privacy_level: 'PUBLIC_TO_EVERYONE',
      commercial_disclosure: true,
      branded_content: true,
    });
    expect(screen.getByText('Branded Content Policy')).toBeDefined();
    expect(screen.getByText('Music Usage Confirmation')).toBeDefined();
  });
});

describe('<TikTokPublishPanel> — audience vs branded content', () => {
  it('locks Branded content (with the reason) while Only you is picked on a photo', () => {
    renderPanel(
      { ...defaultTikTokOptions(), privacy_level: 'SELF_ONLY', commercial_disclosure: true },
      vi.fn(),
      { postType: 'single_image' },
    );
    expect(
      screen.getByRole('checkbox', { name: /Branded content/ }).hasAttribute('disabled'),
    ).toBe(true);
    expect(
      screen.getAllByText('Branded content visibility cannot be set to private.')
        .length,
    ).toBeGreaterThan(0);
  });

  it('keeps Only you visible but disabled once branded content is chosen', () => {
    renderPanel(
      {
        ...defaultTikTokOptions(),
        privacy_level: 'PUBLIC_TO_EVERYONE',
        commercial_disclosure: true,
        branded_content: true,
      },
      vi.fn(),
      { postType: 'single_image' },
    );
    const option = screen.getByRole('option', { name: 'Only you' });
    expect(option.hasAttribute('disabled')).toBe(true);
  });
});

describe('<TikTokPublishPanel> — interactions (#6)', () => {
  it('greys (disables) an interaction the creator forbids', () => {
    renderPanel(ready);
    const stitch = screen.getByRole('switch', { name: 'Allow Stitch' });
    expect(stitch.hasAttribute('disabled')).toBe(true);
  });
});
