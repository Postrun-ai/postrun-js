'use client';

import { memo, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import type { MediaResource } from '@postrun/js';

import { MediaPlaceholder } from '../MediaPlaceholder';
import { PreviewHost } from '../PreviewHost';
import { authorName } from '../author';
import { colorSchemeFor } from '../theme';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import { resolveVariantMedia } from '../media-resolver';
import { type PreviewConnection, isReadyMedia } from '../types';
import { Actions } from './Actions';
import { Caption } from './Caption';
import { Header } from './Header';
import { LinkCard } from './LinkCard';
import { PhotoGrid } from './PhotoGrid';
import { Reel } from './Reel';
import { VideoCover } from './VideoCover';
import { linkDomain } from '../link-domain';
import type { FacebookPreviewVariant } from '../types';
import {
  type FacebookLinkPreview,
  type FacebookPreviewData,
  FacebookPreviewProvider,
  useFacebookPreview,
} from './context';
import { FB, FONT_STACK, PALETTE, type FacebookTheme } from './theme';

export type { FacebookLinkPreview, FacebookPreviewVariant, FacebookPreviewData };
export { useFacebookPreview };

/**
 * How a Facebook Page post will look in the feed, from a Postrun Facebook
 * variant and the posting `Connection`: the Page header, the caption folded at
 * "… See more", one photo or Facebook's 2/3/4/5+ grid, a video cover, or the link
 * card, then Like, Comment and Share. A video with `video_format: 'reel'`
 * renders as a Reel.
 *
 * Composable: `<FacebookPostPreview>` is `<FacebookPreviewRoot>` wrapping the
 * Header, Body, Content and Actions parts. Render the Root yourself to reorder,
 * drop or replace a part; your parts read the same data with
 * `useFacebookPreview()`.
 */
export interface FacebookPreviewRootProps {
  variant: FacebookPreviewVariant;
  /** The posting Page. Name and avatar come from it. */
  connection: PreviewConnection;
  /** Uploaded assets to resolve a draft's media ids against. */
  media?: readonly MediaResource[];
  /** The linked page's title, description and image for `settings.link`. Our
   * API doesn't unfurl links, so you fetch and pass them. */
  linkPreview?: FacebookLinkPreview;
  /** Drawn over every photo and video. */
  mediaOverlay?: MediaOverlay;
  /** A click on a photo or video. "+N" reports the first hidden photo. */
  onMediaClick?: MediaClick;
  /** Facebook shows no counts on a post that isn't out yet, so there is
   * nothing to hide; taken so every card accepts the same props. */
  hideCounts?: boolean;
  /** `auto` (default) follows the OS; `inherit` follows the host's
   * `color-scheme`. Reels are always dark. */
  theme?: FacebookTheme;
  /** Time shown in the header. Default "Just now". */
  time?: string;
  className?: string;
  style?: CSSProperties;
  /** Render inside a shadow root, so the page's CSS can't reach the card and
   * the card's can't leak out. Default true. Set false when your own CSS must
   * style parts you pass as children. */
  isolated?: boolean;
  /** The parts to render, in order: ours, yours, or a mix. */
  children: ReactNode;
}

export type FacebookPostPreviewProps = Omit<FacebookPreviewRootProps, 'children'>;

type DataInput = Pick<
  FacebookPreviewRootProps,
  'variant' | 'connection' | 'media' | 'linkPreview' | 'mediaOverlay' | 'onMediaClick' | 'time'
>;

function useFacebookData({
  variant,
  connection,
  media,
  linkPreview,
  mediaOverlay,
  onMediaClick,
  time = 'Just now',
}: DataInput): FacebookPreviewData {
  const resolved = useMemo(
    () => resolveVariantMedia(variant.media, 'facebook_page', media),
    [variant.media, media],
  );

  return useMemo(() => {
    const ready = resolved.filter(isReadyMedia);
    const domain = variant.settings?.link ? linkDomain(variant.settings.link) : undefined;
    return {
      variant,
      author: { name: authorName(connection), avatar_url: connection.avatar_url },
      time,
      media: ready,
      mediaPending: resolved.length > 0 && ready.length === 0,
      isReel:
        variant.settings?.video_format === 'reel' && resolved.some((item) => item.kind === 'video'),
      link: domain && resolved.length === 0 ? { domain, ...linkPreview } : undefined,
      mediaOverlay,
      onMediaClick,
    };
  }, [variant, resolved, connection, linkPreview, mediaOverlay, onMediaClick, time]);
}

type FrameProps = Pick<
  FacebookPreviewRootProps,
  'theme' | 'className' | 'style' | 'isolated' | 'children'
>;

function FeedFrame({
  data,
  theme = 'auto',
  className,
  style,
  isolated,
  children,
}: FrameProps & { data: FacebookPreviewData }) {
  return (
    <FacebookPreviewProvider value={data}>
      <PreviewHost
        isolated={isolated}
        maxWidth={480}
        className={className}
        style={{ ...PALETTE, ...style }}
      >
        <div style={{ colorScheme: colorSchemeFor(theme), ...cardStyle }}>{children}</div>
      </PreviewHost>
    </FacebookPreviewProvider>
  );
}

const cardStyle: CSSProperties = {
  background: FB.bg,
  color: FB.text,
  border: `1px solid ${FB.divider}`,
  borderRadius: 8,
  boxSizing: 'border-box',
  overflow: 'hidden',
  fontFamily: FONT_STACK,
};

/** The feed card frame (theme and palette) and the data every part reads. */
export function FacebookPreviewRoot({
  theme,
  className,
  style,
  isolated,
  children,
  ...input
}: FacebookPreviewRootProps) {
  const data = useFacebookData(input);
  return (
    <FeedFrame data={data} theme={theme} className={className} style={style} isolated={isolated}>
      {children}
    </FeedFrame>
  );
}

/** The Page's avatar and name, the time and audience, and the menu. */
export const FacebookPreviewHeader = Header;

/** The caption, or Facebook's "What's on your mind?" on an empty post. */
export function FacebookPreviewBody() {
  const { variant, media, mediaPending, link } = useFacebookPreview();
  if (variant.body) {
    return <Caption text={variant.body} style={{ padding: '4px 16px 12px' }} />;
  }
  const isEmpty = media.length === 0 && !mediaPending && !link;
  return isEmpty ? <p style={promptStyle}>What&apos;s on your mind?</p> : null;
}

const promptStyle: CSSProperties = {
  margin: 0,
  padding: '4px 16px 12px',
  fontSize: 15,
  lineHeight: '20px',
  color: FB.muted,
};

/** The video cover, the photos, the processing tile, or the link card. */
export function FacebookPreviewContent() {
  const { media, mediaPending, link } = useFacebookPreview();
  const video = media.find((item) => item.kind !== 'image');

  if (video) {
    return <VideoCover video={video} />;
  }
  if (media.length > 0) {
    return <PhotoGrid photos={media} />;
  }
  if (mediaPending) {
    return (
      <div style={processingStyle}>
        <MediaPlaceholder label="Processing media…" color={FB.muted} background={FB.surface} shimmer />
      </div>
    );
  }
  return link ? <LinkCard link={link} /> : null;
}

const processingStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: 1,
};

/** Like, Comment and Share, never with counts. */
export const FacebookPreviewActions = Actions;

function FacebookPostPreviewImpl({ theme, className, style, isolated, ...input }: FacebookPostPreviewProps) {
  const data = useFacebookData(input);

  if (data.isReel) {
    return (
      <FacebookPreviewProvider value={data}>
        <Reel className={className} style={style} isolated={isolated} />
      </FacebookPreviewProvider>
    );
  }

  return (
    <FeedFrame data={data} theme={theme} className={className} style={style} isolated={isolated}>
      <FacebookPreviewHeader />
      <FacebookPreviewBody />
      <FacebookPreviewContent />
      <FacebookPreviewActions />
    </FeedFrame>
  );
}

/** Memoized: re-renders only when its props change. */
export const FacebookPostPreview = memo(FacebookPostPreviewImpl);
