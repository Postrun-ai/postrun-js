'use client';

import { memo, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  type EnrichedTweet,
  QuotedTweet,
  TweetContainer,
  TweetInReplyTo,
  type TwitterComponents,
} from 'react-tweet';

import type { MediaResource } from '@postrun/js';

import { CaptionTokens } from '../CaptionTokens';
import { MediaPlaceholder } from '../MediaPlaceholder';
import { authorName } from '../author';
import { createPreviewContext } from '../context';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import { resolveVariantMedia } from '../media-resolver';
import { type PreviewTheme, colorSchemeFor } from '../theme';
import {
  isReadyMedia,
  type PreviewConnection,
  type ReadyMedia,
  type XPreviewQuotedTweet,
  type XPreviewVariant,
} from '../types';
import { XAvatar, XHeader } from './XHeader';
import { XMedia } from './XMedia';
import { XPoll } from './XPoll';
import { XPreviewActions } from './XPreviewActions';
import { enrichAsText } from './enrich-as-text';
import { makeRawMediaImg, rawSrcLookup } from './raw-media';
import { toTweet } from './to-tweet';

/**
 * A faithful, pixel-accurate preview of how an X post will look in the feed once
 * published, rendered straight from a Postrun X variant + the posting
 * `Connection`. Built on `react-tweet`: pass the schema, render the preview.
 * Media pixels come from the resolved per-platform renditions — a still-processing
 * asset shows the shared "Processing media…" tile instead of a fake image.
 *
 * Composable: `<XPostPreview>` is `<XPreviewRoot>` wrapping the Header, Body,
 * Content, and Actions parts. Render the Root yourself to reorder, drop, or
 * replace any part; your own parts read the same data through `useXPreview()`.
 */
export interface XPreviewRootProps {
  /** The X variant — either a compose-time write variant or a fetched read
   * variant. A read variant carries its media assets inline; for a compose
   * variant, pass the uploaded assets via `media`. */
  variant: XPreviewVariant;
  /** The posting account — the SDK `Connection`. The header derives the name,
   * @handle, and avatar from it. */
  connection: PreviewConnection;
  /** Uploaded assets to resolve a compose variant's media ids against (e.g.
   * `useMediaUpload().ready`). A read variant carries its own assets inline, so
   * this is only needed for a compose-time draft. */
  media?: readonly MediaResource[];
  /** Show the X verified badge — our API doesn't store it, so you supply it. */
  verified?: boolean;
  /** Content for the quoted card when `settings.quote_tweet_id` is set. */
  quotedTweet?: XPreviewQuotedTweet;
  /** The replied-to account's handle (our schema only stores the parent id). */
  replyToHandle?: string;
  /** Color scheme. `auto` (default) follows the OS color scheme; `inherit`
   * follows the host page's `color-scheme`. */
  theme?: PreviewTheme;
  /** Class applied to the wrapper — your hook for sizing, shadows, etc. */
  className?: string;
  /** Inline styles on the wrapper — e.g. react-tweet CSS variables. */
  style?: CSSProperties;
  /** Override react-tweet's internal pieces (e.g. `next/image` avatars). The
   * card draws its own media, so `MediaImg` only reaches react-tweet parts you
   * render yourself. */
  components?: TwitterComponents;
  /** Drawn over each photo or video, placed over the whole photo (pins, badges). */
  mediaOverlay?: MediaOverlay;
  /** A click or Enter on one photo or video. */
  onMediaClick?: MediaClick;
  /** Hide engagement numbers ("0 votes" on a poll). */
  hideCounts?: boolean;
  /** The parts to render, in order: ours, yours, or a mix. */
  children: ReactNode;
}

export interface XPostPreviewProps extends Omit<XPreviewRootProps, 'children'> {
  /** Show the static action row (icons, no counts). Default true. */
  showActions?: boolean;
}

/** What every X part renders from — read it in your own parts with
 * `useXPreview()`. */
export interface XPreviewData {
  variant: XPreviewVariant;
  /** The react-tweet model of this post, so your parts can render react-tweet's
   * own components (`TweetHeader`, `TweetBody`, …) from it. */
  tweet: EnrichedTweet;
  /** react-tweet component overrides, including the one that keeps our raw
   * media URLs. Pass them to any react-tweet component you render. */
  components: TwitterComponents;
  /** The attached media whose X rendition is ready to show. */
  media: readonly ReadyMedia[];
  /** Media is attached, but none of it has an X rendition yet. */
  mediaPending: boolean;
  /** No body, media, poll, or quote: the body shows X's composer prompt. */
  isEmpty: boolean;
  mediaOverlay?: MediaOverlay;
  onMediaClick?: MediaClick;
  hideCounts: boolean;
}

const [XPreviewProvider, useXPreview] =
  createPreviewContext<XPreviewData>('XPreviewRoot');
export { useXPreview };

/** The card (theme, and the 40px avatar column the parts sit beside) and the
 * data every part reads. */
export function XPreviewRoot({
  variant,
  connection,
  media,
  verified,
  quotedTweet,
  replyToHandle,
  theme = 'auto',
  className,
  style,
  components: componentsProp,
  mediaOverlay,
  onMediaClick,
  hideCounts = false,
  children,
}: XPreviewRootProps) {
  const resolved = useMemo(
    () => resolveVariantMedia(variant.media, 'x', media),
    [variant.media, media],
  );

  const data = useMemo<XPreviewData>(() => {
    const ready = resolved.filter(isReadyMedia);
    const readyQuoted = (quotedTweet?.media ?? []).filter(isReadyMedia);

    // react-tweet transforms media src for Twitter's CDN; map that transform back
    // to our raw url so customer/compose-time media renders.
    const components: TwitterComponents = {
      MediaImg: makeRawMediaImg(rawSrcLookup(ready, readyQuoted)),
      ...componentsProp,
    };

    const tweet = enrichAsText(
      toTweet({
        variant,
        author: {
          name: authorName(connection),
          username: connection.username,
          avatar_url: connection.avatar_url,
          verified,
        },
        media: ready,
        quotedTweet: quotedTweet
          ? {
              author: {
                name: quotedTweet.name,
                username: quotedTweet.username,
                avatar_url: quotedTweet.avatar_url,
              },
              body: quotedTweet.body,
              media: readyQuoted,
            }
          : undefined,
        replyToHandle,
      }),
    );

    return {
      variant,
      tweet,
      components,
      media: ready,
      mediaPending: resolved.length > 0 && ready.length === 0,
      isEmpty:
        !variant.body &&
        resolved.length === 0 &&
        !variant.settings?.poll &&
        !tweet.quoted_tweet,
      mediaOverlay,
      onMediaClick,
      hideCounts,
    };
  }, [
    variant,
    resolved,
    connection,
    verified,
    quotedTweet,
    replyToHandle,
    componentsProp,
    mediaOverlay,
    onMediaClick,
    hideCounts,
  ]);

  return (
    <XPreviewProvider value={data}>
      <div
        data-pr-x=""
        data-theme={theme === 'light' || theme === 'dark' ? theme : undefined}
        className={className}
        style={{ colorScheme: colorSchemeFor(theme), ...style }}
      >
        <style>{FEED_CARD_CSS}</style>
        <TweetContainer>
          <div style={beside}>
            <XAvatar tweet={data.tweet} components={data.components} />
            <div style={column}>{children}</div>
          </div>
        </TweetContainer>
      </div>
    </XPreviewProvider>
  );
}

const beside: CSSProperties = { display: 'flex', gap: 12 };

const column: CSSProperties = { flex: '1 1 0', minWidth: 0 };

const BODY_FONT_PX = 15;
const BODY_LINE_PX = 20;

/** X's palette today, as `light-dark()` pairs over react-tweet's: dark is X's
 * black, not the old navy. It resolves against the card's `color-scheme`, so
 * `auto` follows the OS and `inherit` the host. The body size is the feed's. */
const FEED_CARD_CSS = `[data-pr-x] .react-tweet-theme {
  --tweet-body-font-size: ${BODY_FONT_PX}px;
  --tweet-body-line-height: ${BODY_LINE_PX}px;
  --tweet-border: 1px solid light-dark(rgb(207, 217, 222), rgb(47, 51, 54));
  --tweet-font-color: light-dark(rgb(15, 20, 25), rgb(231, 233, 234));
  --tweet-font-color-secondary: light-dark(rgb(83, 100, 113), rgb(113, 118, 123));
  --tweet-bg-color: light-dark(#fff, #000);
  --tweet-bg-color-hover: light-dark(rgb(247, 249, 249), rgb(8, 8, 8));
  --tweet-quoted-bg-color-hover: light-dark(rgba(0, 0, 0, 0.03), rgba(255, 255, 255, 0.03));
  --tweet-color-blue-secondary: light-dark(rgb(0, 111, 214), rgb(29, 155, 240));
  --tweet-color-blue-secondary-hover: light-dark(rgba(0, 111, 214, 0.1), rgba(29, 155, 240, 0.1));
  --tweet-verified-blue-color: rgb(29, 155, 240);
  border-color: light-dark(rgb(239, 243, 244), rgb(47, 51, 54));
  border-radius: 16px;
}`;

/** The name, @handle and "· now" line, and "Replying to" on a reply. */
export function XPreviewHeader() {
  const { tweet } = useXPreview();
  return (
    <>
      <XHeader tweet={tweet} />
      {tweet.in_reply_to_screen_name ? <TweetInReplyTo tweet={tweet} /> : null}
    </>
  );
}

/** The post text, highlighted as X does but rendered as plain text that links
 * nowhere, or X's muted "What's happening?" prompt when the post is empty. */
export function XPreviewBody() {
  const { variant, isEmpty } = useXPreview();
  if (isEmpty) {
    return <p style={emptyBodyStyle}>What&apos;s happening?</p>;
  }
  if (!variant.body) {
    return null;
  }
  return (
    <p style={bodyStyle} dir="auto">
      <CaptionTokens network="x" text={variant.body} color={HIGHLIGHT} />
    </p>
  );
}

const bodyStyle: CSSProperties = {
  margin: 'var(--tweet-body-margin)',
  fontSize: BODY_FONT_PX,
  fontWeight: 'var(--tweet-body-font-weight)',
  lineHeight: `${BODY_LINE_PX}px`,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'break-word',
};

const emptyBodyStyle: CSSProperties = {
  ...bodyStyle,
  color: 'var(--tweet-font-color-secondary)',
};

const HIGHLIGHT = 'var(--tweet-color-blue-primary)';

/** Media (or its processing tile), the poll, and the quoted post. */
export function XPreviewContent() {
  const { variant, tweet, media, mediaPending, mediaOverlay, onMediaClick, hideCounts } =
    useXPreview();
  return (
    <>
      <XMedia media={media} overlay={mediaOverlay} onClick={onMediaClick} />
      {mediaPending ? <ProcessingTile /> : null}
      {/* Poll is mutually exclusive with media/quote/card (enforced by the
          contract), so it renders in their place. */}
      {variant.settings?.poll ? (
        <XPoll poll={variant.settings.poll} hideCounts={hideCounts} />
      ) : null}
      {tweet.quoted_tweet ? <QuotedTweet tweet={tweet.quoted_tweet} /> : null}
    </>
  );
}

/** Shown while attached media has no X rendition yet. A 16:9 frame (X's common
 * media aspect) reserves the space so the card doesn't jump when the pixels
 * land. The fill is a quiet theme-aware grey (NOT X's brand blue) so the
 * "Processing media…" line reads clearly. */
function ProcessingTile() {
  return (
    <div style={processingFrameStyle}>
      <MediaPlaceholder
        label="Processing media…"
        color="var(--tweet-font-color-secondary, #536471)"
        background="color-mix(in srgb, currentColor 6%, transparent)"
        shimmer
      />
    </div>
  );
}

const processingFrameStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  aspectRatio: '16 / 9',
  marginTop: 'var(--tweet-body-margin, 12px)',
  borderRadius: 16,
  overflow: 'hidden',
  border: '1px solid var(--tweet-color-gray-secondary, rgba(15,20,25,0.1))',
};

export { XPreviewActions };

function XPostPreviewImpl({ showActions = true, ...rootProps }: XPostPreviewProps) {
  return (
    <XPreviewRoot {...rootProps}>
      <XPreviewHeader />
      <XPreviewBody />
      <XPreviewContent />
      {showActions ? <XPreviewActions /> : null}
    </XPreviewRoot>
  );
}

/** Memoized: re-renders only when its props change. */
export const XPostPreview = memo(XPostPreviewImpl);
