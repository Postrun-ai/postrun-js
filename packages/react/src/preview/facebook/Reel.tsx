import type { CSSProperties } from 'react';
import { LuForward, LuMessageCircle, LuThumbsUp } from 'react-icons/lu';

import { ExpandableText } from '../ExpandableText';
import { MediaPlaceholder } from '../MediaPlaceholder';
import { MediaFrame } from '../MediaFrame';
import { PreviewHost } from '../PreviewHost';
import { Avatar } from './Header';
import { PlayButton } from './VideoCover';
import { useFacebookPreview } from './context';
import { FILL, FONT_STACK } from './theme';

const REEL_ASPECT = 9 / 16;

/** A video as a Facebook Reel: always dark, 9:16, the Page and caption
 * over the bottom of the video, and the Like, Comment and Share rail. */
export function Reel({
  className,
  style,
  isolated,
}: {
  className?: string;
  style?: CSSProperties;
  isolated?: boolean;
}) {
  const { author, variant, media, mediaPending, mediaOverlay, onMediaClick } = useFacebookPreview();
  const video = media.find((item) => item.kind !== 'image');

  return (
    <PreviewHost isolated={isolated} maxWidth={300} className={className} style={style}>
      <div style={cardStyle}>
        {video ? (
          <MediaFrame
            media={video}
            frameAspect={REEL_ASPECT}
            overlay={mediaOverlay}
            onClick={onMediaClick}
            style={FILL}
          >
            <video src={video.src} preload="metadata" muted playsInline style={FILL} />
          </MediaFrame>
        ) : (
          <MediaPlaceholder
            label={mediaPending ? 'Processing media…' : 'No media yet'}
            color="rgba(255, 255, 255, 0.6)"
            background="transparent"
            shimmer={mediaPending}
          />
        )}
        <div style={topShadeStyle} />
        <div style={bottomShadeStyle} />
        <span style={titleStyle}>Reels</span>
        <PlayButton />
        <div style={railStyle} aria-hidden>
          <LuThumbsUp size={26} strokeWidth={1.75} />
          <LuMessageCircle size={26} strokeWidth={1.75} style={{ transform: 'scaleX(-1)' }} />
          <LuForward size={26} strokeWidth={1.75} />
        </div>
        <div style={infoStyle}>
          <div style={authorStyle}>
            <Avatar src={author.avatar_url} size={32} />
            <span style={nameStyle}>{author.name}</span>
            <span style={followStyle}>Follow</span>
          </div>
          {variant.body ? (
            <ExpandableText text={variant.body} lines={1} style={captionStyle} />
          ) : null}
          <span style={audioStyle}>♫ Original audio</span>
        </div>
      </div>
    </PreviewHost>
  );
}

const cardStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: REEL_ASPECT,
  borderRadius: 12,
  overflow: 'hidden',
  background: '#000',
  color: '#fff',
  fontFamily: FONT_STACK,
};

const overVideo: CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
};

const topShadeStyle: CSSProperties = {
  ...overVideo,
  top: 0,
  left: 0,
  right: 0,
  height: 96,
  background: 'linear-gradient(rgba(0, 0, 0, 0.5), transparent)',
};

const bottomShadeStyle: CSSProperties = {
  ...overVideo,
  bottom: 0,
  left: 0,
  right: 0,
  height: 220,
  background: 'linear-gradient(transparent, rgba(0, 0, 0, 0.65))',
};

const titleStyle: CSSProperties = {
  ...overVideo,
  top: 14,
  left: 14,
  fontSize: 20,
  fontWeight: 700,
  lineHeight: '24px',
};

const railStyle: CSSProperties = {
  ...overVideo,
  right: 12,
  bottom: 110,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 22,
};

const infoStyle: CSSProperties = {
  ...overVideo,
  left: 14,
  right: 56,
  bottom: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

const authorStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
};

const nameStyle: CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  lineHeight: '20px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const followStyle: CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  background: 'rgba(255, 255, 255, 0.22)',
  fontSize: 13,
  fontWeight: 600,
  lineHeight: '16px',
};

const captionStyle: CSSProperties = {
  fontSize: 15,
  lineHeight: '20px',
  pointerEvents: 'auto',
};

const audioStyle: CSSProperties = {
  fontSize: 13,
  lineHeight: '16px',
  color: 'rgba(255, 255, 255, 0.85)',
};
