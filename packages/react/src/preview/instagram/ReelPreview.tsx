'use client';

import type { CSSProperties } from 'react';
import {
  FiBookmark,
  FiHeart,
  FiMessageCircle,
  FiMoreHorizontal,
  FiSend,
} from 'react-icons/fi';
import { MdMusicNote, MdVerified } from 'react-icons/md';

import { ExpandableText } from '../ExpandableText';
import { PreviewHost } from '../PreviewHost';
import { MediaFrame } from '../MediaFrame';
import { MediaPlaceholder } from '../MediaPlaceholder';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';
import type { InstagramAuthor } from './Header';

export interface ReelPreviewProps {
  author: InstagramAuthor;
  body: string;
  media: readonly ReadyMedia[];
  /** Media is referenced but its pixels aren't resolved yet (still processing). */
  pending?: boolean;
  /** The reel's audio label (`settings.audio_name`); defaults to "Original audio". */
  audioName?: string;
  /** Drawn over the reel's video. */
  mediaOverlay?: MediaOverlay;
  /** A click or Enter on the video (not on the caption or the rail). */
  onMediaClick?: MediaClick;
  className?: string;
  style?: CSSProperties;
  /** Render inside a shadow root, so the page's CSS can't reach the card and
   * the card's can't leak out. Default true. Set false when your own CSS must
   * style parts you pass as children. */
  isolated?: boolean;
}

/**
 * An Instagram Reel preview — the 9:16 vertical card: full-bleed video, the
 * username/verified + caption overlaid bottom-left, an audio row ("♪ <audio>"),
 * and the right action rail (like/comment/share/save/more — no fabricated
 * counts). Always dark, like the real Reels surface. The caption uses the shared
 * `ExpandableText` fold so the full text is readable (no silent truncation).
 */
export function ReelPreview({
  author,
  body,
  media,
  pending = false,
  audioName,
  mediaOverlay,
  onMediaClick,
  className,
  style,
  isolated,
}: ReelPreviewProps) {
  const first = media[0];
  const username = author.username;

  return (
    <PreviewHost isolated={isolated} maxWidth={320} className={className} style={style}>
      <div style={cardStyle}>
        {first ? (
          <MediaFrame
            media={first}
            frameAspect={REEL_ASPECT}
            overlay={mediaOverlay}
            onClick={onMediaClick}
            style={coverStyle}
          >
            {first.kind === 'video' ? (
              <video src={first.src} autoPlay muted loop playsInline style={coverStyle} />
            ) : (
              <img src={first.src} alt={first.alt ?? ''} style={coverStyle} />
            )}
          </MediaFrame>
        ) : (
          <MediaPlaceholder
            label={pending ? 'Processing media…' : 'No media yet'}
            color="rgba(255,255,255,0.55)"
            background="transparent"
            shimmer={pending}
          />
        )}
        <div style={scrimStyle} />

        <div style={infoStyle}>
          <div style={authorRowStyle}>
            {username ? (
              <span style={{ fontWeight: 600, fontSize: 14 }}>{username}</span>
            ) : null}
            {author.verified ? (
              <MdVerified size={13} aria-label="Verified" role="img" style={{ color: '#fff' }} />
            ) : null}
          </div>
          {body ? (
            <ExpandableText
              text={body}
              lines={2}
              toggleColor="rgba(255,255,255,0.7)"
              style={captionStyle}
            />
          ) : null}
          <div style={audioStyle}>
            <MdMusicNote size={14} aria-hidden />
            <span>{audioName ?? 'Original audio'}</span>
          </div>
        </div>

        <div style={railStyle}>
          <FiHeart size={26} aria-label="Like" role="img" />
          <FiMessageCircle size={26} aria-label="Comment" role="img" />
          <FiSend size={26} aria-label="Share" role="img" />
          <FiBookmark size={26} aria-label="Save" role="img" />
          <FiMoreHorizontal size={22} aria-hidden />
        </div>
      </div>
    </PreviewHost>
  );
}

const REEL_ASPECT = 9 / 16;

const cardStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: REEL_ASPECT,
  borderRadius: 12,
  overflow: 'hidden',
  background: '#000',
  color: '#fff',
  colorScheme: 'dark',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
};

const coverStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

const scrimStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background:
    'linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(0,0,0,0.55) 100%)',
  pointerEvents: 'none',
};

const infoStyle: CSSProperties = {
  position: 'absolute',
  left: 12,
  right: 60,
  bottom: 14,
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  textShadow: '0 1px 3px rgba(0,0,0,0.5)',
};

const authorRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
};

const captionStyle: CSSProperties = {
  fontSize: 13,
  lineHeight: 1.35,
};

const audioStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
};

const railStyle: CSSProperties = {
  position: 'absolute',
  right: 8,
  bottom: 16,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 18,
  color: '#fff',
  filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.4))',
};
