/*! Adapted from @gobrand/social-previews (https://github.com/go-brand/social-previews).
 * @license MIT. Copyright (c) 2026 Go Brand LLC.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions: The above copyright notice and this
 * permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
'use client';

import { memo, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import type {
  MediaResource,
  PostType,
  YouTubePrivacyStatus,
} from '@postrun/js';

import { CaptionTokens } from '../CaptionTokens';
import { ExpandableText } from '../ExpandableText';
import { authorName } from '../author';
import { PreviewHost } from '../PreviewHost';
import { createPreviewContext } from '../context';
import { resolveVariantMedia } from '../media-resolver';
import { colorSchemeFor } from '../theme';
import {
  isReadyMedia,
  type PreviewConnection,
  type ReadyMedia,
  type ResolvedMedia,
  type YouTubePreviewVariant,
} from '../types';
import { Avatar } from './Avatar';
import { PlayerPlaceholder } from './PlayerPlaceholder';
import { ShortPreview } from './ShortPreview';
import { DislikeIcon, LikeIcon, MoreIcon, PlayButton, SaveIcon, ShareIcon } from './icons';
import { AlteredContent, TitleText } from './labels';
import { type YouTubeTheme, YT_CARD_FONT, YT_FONT, YT_VAR, paletteVars, varRef } from './theme';

/**
 * A preview of how a YouTube upload will look, rendered from a Postrun YouTube
 * variant and the posting `Connection`. A `short` renders as the Shorts player
 * (9:16); anything else as youtube.com's one-column watch page: the player edge
 * to edge (the custom thumbnail, else the video's first frame, with its length),
 * the title as YouTube clamps it, the channel with its @handle, and the
 * description box, whose first line carries the visibility where YouTube shows
 * views and date, folded at three lines. Labels YouTube derives from the settings
 * show too: "How this was made" for altered or synthetic content, and "Comments
 * are turned off" for a video made for kids. Nothing is invented: no views,
 * dates or counts.
 *
 * YouTube sets its pages in Roboto. The preview asks for it and falls back to
 * Arial; load Roboto on the page, or name your loaded family in `--pr-yt-font`
 * (through `style` or `className`), to match youtube.com.
 *
 * Composable: for a long-form video, `<YouTubePostPreview>` is
 * `<YouTubePreviewRoot>` wrapping the Content, Header, Actions and Body parts;
 * your own parts read the same data through `useYouTubePreview()`. A Short
 * renders the Shorts player instead.
 */
export interface YouTubePreviewRootProps {
  /** The YouTube variant: a compose-time draft or a fetched one. */
  variant: YouTubePreviewVariant;
  /** The posting channel. Its name, @handle and avatar come from it. */
  connection: PreviewConnection;
  /** Uploaded assets to resolve the draft's video and `thumbnail_media_id`
   * against (e.g. `useMediaUpload().ready`). */
  media?: readonly MediaResource[];
  /** The post shape the server derived (`POST /v1/posts/validate`'s
   * `variants[].post_type`); `short` shows the Shorts player. Defaults to the
   * fetched variant's own `post_type`. */
  postType?: PostType | null;
  /** Color scheme of the watch page. `auto` (default) follows the OS. A Short's
   * player is always dark; only its Subscribe button follows the scheme, as on
   * YouTube. */
  theme?: YouTubeTheme;
  className?: string;
  style?: CSSProperties;
  /** Render inside a shadow root, so the page's CSS can't reach the card and
   * the card's can't leak out. Default true. Set false when your own CSS must
   * style parts you pass as children. */
  isolated?: boolean;
  children: ReactNode;
}

export type YouTubePostPreviewProps = Omit<YouTubePreviewRootProps, 'children'>;

/** What every YouTube part renders from. */
export interface YouTubePreviewData {
  variant: YouTubePreviewVariant;
  isShort: boolean;
  /** The title as YouTube stores it (trimmed); empty until one is written. */
  title: string;
  description: string;
  channel: { name: string; handle: string | null; avatar_url: string | null };
  /** The attached video: `ready` once its YouTube rendition is, `processing`
   * before that, `null` when none is attached. */
  video: ResolvedMedia | null;
  /** The attached video's length in milliseconds, once known. */
  durationMs: number | null;
  /** The custom thumbnail, once ready. */
  thumbnail: ReadyMedia | null;
  privacy: YouTubePrivacyStatus | undefined;
  /** Disclosed as altered or synthetic content. */
  altered: boolean;
  /** Declared made for kids: YouTube turns comments off. */
  madeForKids: boolean;
}

const [YouTubePreviewProvider, useYouTubePreview] =
  createPreviewContext<YouTubePreviewData>('YouTubePreviewRoot');
export { useYouTubePreview };

type PreviewInput = Pick<
  YouTubePreviewRootProps,
  'variant' | 'connection' | 'media' | 'postType'
>;

function usePreviewData({
  variant,
  connection,
  media,
  postType,
}: PreviewInput): YouTubePreviewData {
  const thumbnailId = variant.settings?.thumbnail_media_id;
  const resolved = useMemo(
    () => resolveVariantMedia(variant.media, 'youtube', media),
    [variant.media, media],
  );
  const thumbnail = useMemo(
    () =>
      thumbnailId
        ? resolveVariantMedia([{ media_id: thumbnailId }], 'youtube', media)[0]
        : undefined,
    [thumbnailId, media],
  );

  return useMemo(() => {
    const settings = variant.settings;
    const video = resolved.find((item) => item.kind === 'video') ?? null;
    return {
      variant,
      isShort: (postType ?? variant.post_type) === 'short',
      title: settings?.title?.trim() ?? '',
      description: variant.body ?? '',
      channel: {
        name: authorName(connection),
        handle: connection.username,
        avatar_url: connection.avatar_url,
      },
      video,
      durationMs: video ? sourceDuration(variant, media, video.id) : null,
      thumbnail: thumbnail && isReadyMedia(thumbnail) ? thumbnail : null,
      privacy: settings?.privacy_status,
      altered: settings?.contains_synthetic_media === true,
      madeForKids: settings?.self_declared_made_for_kids === true,
    };
  }, [variant, resolved, thumbnail, connection, postType, media]);
}

function sourceDuration(
  variant: YouTubePreviewVariant,
  media: readonly MediaResource[] | undefined,
  id: string,
): number | null {
  const ref = variant.media?.find((item) => item.media_id === id);
  const asset = ref && 'media' in ref && ref.media ? ref.media : media?.find((item) => item.id === id);
  return asset?.source?.duration_ms ?? null;
}

function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

const PRIVACY_LABEL: Record<YouTubePrivacyStatus, string> = {
  public: 'Public',
  unlisted: 'Unlisted',
  private: 'Private',
};

/** The watch page (theme + palette) and the data every part reads. */
export function YouTubePreviewRoot({
  variant,
  connection,
  media,
  postType,
  theme = 'auto',
  className,
  style,
  isolated,
  children,
}: YouTubePreviewRootProps) {
  const data = usePreviewData({ variant, connection, media, postType });
  return (
    <YouTubePreviewProvider value={data}>
      <PreviewHost
        isolated={isolated}
        maxWidth={512}
        className={className}
        style={{ ...paletteVars(), ...style }}
      >
        <div style={{ colorScheme: colorSchemeFor(theme), ...pageStyle }}>{children}</div>
      </PreviewHost>
    </YouTubePreviewProvider>
  );
}

/** The player, edge to edge: the custom thumbnail, else the video's first
 * frame, with the video's length; it plays the video inline. Before the video
 * is ready, the player with what it is waiting for. */
export function YouTubePreviewContent() {
  const { video, thumbnail, durationMs } = useYouTubePreview();
  const [playing, setPlaying] = useState(false);
  const ready = video && isReadyMedia(video) ? video : null;
  const waiting = video ? 'Processing video…' : 'Your video will appear here';

  if (ready && playing) {
    return (
      <div style={playerStyle}>
        <video src={ready.src} controls autoPlay playsInline style={fillStyle} />
      </div>
    );
  }

  const poster = thumbnail ? (
    <img src={thumbnail.src} alt="" style={{ ...fillStyle, objectFit: 'cover' }} />
  ) : ready ? (
    <video src={`${ready.src}#t=0.1`} preload="metadata" muted playsInline style={fillStyle} />
  ) : null;

  if (!poster) {
    return (
      <div style={{ ...playerStyle, color: 'rgba(255,255,255,0.7)' }}>
        <PlayerPlaceholder
          glyph={<PlayButton width={48} fill="rgba(255,255,255,0.2)" arrow="#000" />}
          label={waiting}
          shimmer={video !== null}
        />
      </div>
    );
  }

  return (
    <div style={playerStyle}>
      {poster}
      {ready ? (
        <button
          type="button"
          aria-label="Play video"
          onClick={() => setPlaying(true)}
          style={playOverlayStyle}
        >
          {durationMs ? <span style={durationStyle}>{formatDuration(durationMs)}</span> : null}
        </button>
      ) : (
        <span style={statusPillStyle}>{waiting}</span>
      )}
    </div>
  );
}

/** The title, clamped to two lines as YouTube does. */
export function YouTubePreviewHeader() {
  const { title } = useYouTubePreview();
  return title ? (
    <h3 style={titleStyle}>
      <TitleText title={title} hashtagStyle={{ color: varRef(YT_VAR.link) }} />
    </h3>
  ) : (
    <h3 aria-label="No title yet" style={{ ...titleStyle, display: 'block' }}>
      <span aria-hidden style={titleSkeletonStyle} />
    </h3>
  );
}

/** The channel row (avatar, channel name over its @handle, and Subscribe),
 * then YouTube's action buttons: like and dislike, share, save and more. */
export function YouTubePreviewActions() {
  const { channel } = useYouTubePreview();
  return (
    <>
      <div style={channelRowStyle}>
        <Avatar url={channel.avatar_url} name={channel.name} size={40} />
        <span style={channelTextStyle}>
          <span style={channelNameStyle}>{channel.name}</span>
          {channel.handle ? <span style={handleStyle}>@{channel.handle}</span> : null}
        </span>
        <span aria-hidden style={subscribeStyle}>
          Subscribe
        </span>
      </div>
      <div aria-hidden style={actionRowStyle}>
        <span style={ratingStyle}>
          <span style={actionStyle}>
            <LikeIcon />
            <span style={likeDividerStyle} />
          </span>
          <span style={actionStyle}>
            <DislikeIcon />
          </span>
        </span>
        <span style={{ ...actionStyle, borderRadius: 20 }}>
          <ShareIcon />
        </span>
        <span style={{ ...actionStyle, borderRadius: 20 }}>
          <SaveIcon />
        </span>
        <span style={{ ...actionStyle, borderRadius: 20 }}>
          <MoreIcon />
        </span>
      </div>
    </>
  );
}

/** The description box: the visibility on YouTube's bold first line, then the
 * description folded at three lines with "…more", its links, hashtags and
 * timestamps in YouTube's link color; then what YouTube adds from the
 * settings. */
export function YouTubePreviewBody() {
  const { description, privacy, altered, madeForKids } = useYouTubePreview();
  const hasDescription = description.trim().length > 0;
  return (
    <>
      {privacy || hasDescription || altered ? (
        <div style={descriptionStyle}>
          {privacy ? <p style={infoLineStyle}>{PRIVACY_LABEL[privacy]}</p> : null}
          {hasDescription ? (
            <ExpandableText
              text={description}
              lines={3}
              moreLabel="more"
              lessLabel="Show less"
              toggleWeight={500}
              render={(shown) => (
                <CaptionTokens network="youtube" text={shown} color={varRef(YT_VAR.link)} />
              )}
            />
          ) : null}
          {altered ? (
            <AlteredContent style={{ marginTop: privacy || hasDescription ? 24 : 0 }} />
          ) : null}
        </div>
      ) : null}
      {madeForKids ? <p style={commentsOffStyle}>Comments are turned off.</p> : null}
    </>
  );
}

function YouTubePostPreviewImpl({
  theme,
  className,
  style,
  isolated,
  ...input
}: YouTubePostPreviewProps) {
  const data = usePreviewData(input);

  if (data.isShort) {
    return (
      <ShortPreview data={data} theme={theme} className={className} style={style} isolated={isolated} />
    );
  }

  return (
    <YouTubePreviewRoot {...input} theme={theme} className={className} style={style} isolated={isolated}>
      <YouTubePreviewContent />
      <YouTubePreviewHeader />
      <YouTubePreviewActions />
      <YouTubePreviewBody />
    </YouTubePreviewRoot>
  );
}

/** Memoized. */
export const YouTubePostPreview = memo(YouTubePostPreviewImpl);

const SIDE = 16;

const pageStyle: CSSProperties = {
  background: varRef(YT_VAR.bg),
  color: varRef(YT_VAR.text),
  paddingBottom: SIDE,
  boxSizing: 'border-box',
  overflow: 'hidden',
  fontFamily: YT_CARD_FONT,
  fontSize: 14,
  lineHeight: '20px',
};

const playerStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: '16 / 9',
  background: '#000',
  overflow: 'hidden',
};

const fillStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  background: '#000',
};

const playOverlayStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  background: 'transparent',
  border: 0,
  padding: 0,
  cursor: 'pointer',
};

const durationStyle: CSSProperties = {
  position: 'absolute',
  right: 8,
  bottom: 8,
  padding: '0 4px',
  borderRadius: 4,
  background: 'rgba(0,0,0,0.6)',
  color: '#fff',
  fontFamily: YT_FONT,
  fontSize: 12,
  lineHeight: '18px',
  fontWeight: 500,
};

const statusPillStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: '50%',
  transform: 'translate(-50%, -50%)',
  padding: '6px 12px',
  borderRadius: 8,
  background: 'rgba(0,0,0,0.6)',
  color: '#fff',
  fontSize: 12,
  lineHeight: '18px',
  fontWeight: 500,
  whiteSpace: 'nowrap',
};

const titleStyle: CSSProperties = {
  margin: `16px ${SIDE}px 0`,
  fontSize: 18,
  lineHeight: '24px',
  fontWeight: 600,
  letterSpacing: '-0.016em',
  textWrap: 'balance',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
};

const titleSkeletonStyle: CSSProperties = {
  display: 'block',
  width: '64%',
  height: 16,
  margin: '4px 0',
  borderRadius: 4,
  background: 'color-mix(in srgb, currentColor 10%, transparent)',
};

const channelRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: 42,
  margin: `12px ${SIDE}px 0`,
  minWidth: 0,
};

const channelTextStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minWidth: 0,
  marginLeft: 12,
  marginRight: 16,
};

const ellipsis: CSSProperties = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const channelNameStyle: CSSProperties = {
  ...ellipsis,
  fontSize: 16,
  lineHeight: '22px',
  fontWeight: 500,
};

const handleStyle: CSSProperties = {
  ...ellipsis,
  fontSize: 12,
  lineHeight: '18px',
  color: varRef(YT_VAR.muted),
};

const subscribeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  height: 40,
  padding: '0 16px',
  borderRadius: 20,
  background: varRef(YT_VAR.text),
  color: varRef(YT_VAR.inverse),
  fontSize: 14,
  fontWeight: 500,
};

const actionRowStyle: CSSProperties = {
  display: 'flex',
  gap: 8,
  margin: `16px ${SIDE}px 0`,
};

const ratingStyle: CSSProperties = {
  display: 'flex',
  flex: 2,
  borderRadius: 20,
  overflow: 'hidden',
};

const actionStyle: CSSProperties = {
  position: 'relative',
  display: 'grid',
  placeItems: 'center',
  flex: 1,
  height: 40,
  background: varRef(YT_VAR.chip),
};

const likeDividerStyle: CSSProperties = {
  position: 'absolute',
  right: 0,
  top: 8,
  width: 1,
  height: 24,
  background: varRef(YT_VAR.border),
};

const descriptionStyle: CSSProperties = {
  margin: `16px ${SIDE}px 0`,
  padding: 12,
  borderRadius: 12,
  background: varRef(YT_VAR.chip),
  overflowWrap: 'anywhere',
};

const infoLineStyle: CSSProperties = {
  margin: 0,
  fontWeight: 500,
};

const commentsOffStyle: CSSProperties = {
  margin: `24px ${SIDE}px 0`,
  textAlign: 'center',
};
