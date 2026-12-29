'use client';

import type {
  PostValidation,
  PostType,
  TikTokCreatorInfo,
  TikTokOptionsValue,
} from '@postrun/js';
import {
  brandedContentDeclared,
  parseFieldPath,
  tiktokOptionsReady,
  TIKTOK_PROCESSING_NOTICE,
} from '@postrun/js';
import type { UseQueryResult } from '@tanstack/react-query';
import type { CSSProperties } from 'react';

import { AudienceSelect } from './AudienceSelect';
import { TikTokCaptionField } from './CaptionField';
import { CommercialDisclosure } from './CommercialDisclosure';
import { Declaration } from './Declaration';
import { InteractionToggles } from './InteractionToggles';
import { colorSchemeFor } from '../theme';
import { type TikTokTheme, TT_VAR, paletteVars, varRef } from './theme';
import { Notice, Row, Switch, TOKENS } from './ui';

/**
 * The TikTok publish/confirmation panel — the surface that turns a preview into
 * an explicit publish flow. It composes the editable caption, the photo-only
 * audience, interactions, commercial disclosure, the AI-generated
 * toggle, the processing notice, the consent declaration directly above the
 * button, and the consent-gated Post button — which fires `onPost` ONLY on an
 * explicit click and is enabled only once the server's verdict on the content as
 * it is now says this variant has no issues. TikTok publishes every
 * video publicly, so the audience select is shown for photo posts only.
 *
 * All logic comes from `@postrun/js` (the single source); this is the render.
 */
export interface TikTokPublishPanelProps {
  /** The post shape this publish flow is for. It's server-DERIVED from the media
   * (read-only on the API), so the composer passes the shape it knows it's
   * building — `video` vs a `single_image` / `carousel` photo post — which drives
   * the audience and interaction controls. */
  postType: PostType;
  /** The query that checks the post this panel publishes:
   * `usePostrunQuery` with `postsValidateOptions({ client, body })`. Key it on the
   * body as it is now, with `placeholderData: keepPreviousData`. Post is enabled
   * only when the verdict is for that body and reports no issue for this variant.
   * The caption shows the counter of the last verdict, marked as re-checking
   * while it is for an older body. */
  validation: Pick<
    UseQueryResult<PostValidation>,
    'data' | 'isPlaceholderData'
  >;
  /** Live creator info (audience options, interaction gates). */
  creatorInfo: TikTokCreatorInfo;
  /** Editable caption (controlled) + its setter. */
  caption: string;
  onCaptionChange: (value: string) => void;
  /** The TikTok options value (controlled) + its setter. */
  options: TikTokOptionsValue;
  onOptionsChange: (value: TikTokOptionsValue) => void;
  /** Fired ONLY on an explicit Post click — the affirmative-consent gate. */
  onPost: () => void;
  /** Disable the button + show a busy label while a publish is in flight. */
  posting?: boolean;
  /** Colour scheme. `auto` (default) follows the OS preference. */
  theme?: TikTokTheme;
  className?: string;
  style?: CSSProperties;
}

export function TikTokPublishPanel({
  postType,
  validation,
  creatorInfo,
  caption,
  onCaptionChange,
  options,
  onOptionsChange,
  onPost,
  posting = false,
  theme = 'auto',
  className,
  style,
}: TikTokPublishPanelProps) {
  const isVideo = postType === 'video';

  const verdict = validation.data;
  const current = verdict !== undefined && !validation.isPlaceholderData;
  const entry = verdict?.variants.find((v) => v.platform === 'tiktok');
  const accepted =
    current &&
    entry !== undefined &&
    verdict?.issues.every(
      (issue) => parseFieldPath(issue.field).variantIndex !== entry.index,
    ) === true;
  const ready = accepted && tiktokOptionsReady(options, isVideo);

  return (
    <div
      className={className}
      style={{
        ...paletteVars(),
        colorScheme: colorSchemeFor(theme),
        ...panelStyle,
        color: varRef(TT_VAR.text),
        ...style,
      }}
    >
      <TikTokCaptionField
        value={caption}
        onChange={onCaptionChange}
        usage={entry?.usage.body}
        stale={!current}
      />

      {isVideo ? null : (
        <>
          <Divider />
          <AudienceSelect
            creatorInfo={creatorInfo}
            value={options}
            onChange={onOptionsChange}
          />
        </>
      )}

      <Divider />
      <InteractionToggles
        creatorInfo={creatorInfo}
        value={options}
        onChange={onOptionsChange}
        isVideo={isVideo}
      />

      <Divider />
      <CommercialDisclosure
        value={options}
        onChange={onOptionsChange}
        isVideo={isVideo}
      />

      <Divider />
      <Row
        label="AI-generated content"
        sublabel="Disclose if this post was created or substantially edited with AI."
        control={
          <Switch
            checked={options.ai_generated}
            ariaLabel="AI-generated content"
            onChange={(next) => onOptionsChange({ ...options, ai_generated: next })}
          />
        }
      />

      <Divider />
      <Notice>{TIKTOK_PROCESSING_NOTICE}</Notice>

      {/* declaration sits DIRECTLY above the Post button */}
      <Declaration brandedContent={brandedContentDeclared(options)} />

      <button
        type="button"
        disabled={!ready || posting}
        onClick={onPost}
        style={{
          ...postButtonStyle,
          opacity: !ready || posting ? 0.5 : 1,
          cursor: !ready || posting ? 'not-allowed' : 'pointer',
        }}
      >
        {posting ? 'Posting…' : 'Post'}
      </button>
    </div>
  );
}

function Divider() {
  return <div style={dividerStyle} />;
}

const panelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  width: '100%',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
};

const dividerStyle: CSSProperties = {
  height: 1,
  background: TOKENS.BORDER,
};

const postButtonStyle: CSSProperties = {
  width: '100%',
  border: 0,
  borderRadius: 10,
  background: TOKENS.ACCENT,
  color: '#fff',
  fontSize: 15,
  fontWeight: 600,
  padding: '12px 16px',
  transition: 'opacity 160ms ease',
};
