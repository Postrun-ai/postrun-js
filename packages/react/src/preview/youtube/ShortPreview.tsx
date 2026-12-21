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

import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { MdClose } from 'react-icons/md';

import { CaptionTokens } from '../CaptionTokens';
import { PreviewHost } from '../PreviewHost';
import { colorSchemeFor } from '../theme';
import { isReadyMedia } from '../types';
import { Avatar } from './Avatar';
import { PlayerPlaceholder } from './PlayerPlaceholder';
import type { YouTubePreviewData } from './YouTubePostPreview';
import { CommentIcon, HeartIcon, ShareIcon, ShortsIcon } from './icons';
import { AlteredContent, PrivacyBadge, TitleText } from './labels';
import { type YouTubeTheme, YT_CARD_FONT, YT_VAR, paletteVars, varRef } from './theme';

export function ShortPreview({
  data,
  theme = 'auto',
  className,
  style,
  isolated,
}: {
  data: YouTubePreviewData;
  theme?: YouTubeTheme;
  className?: string;
  style?: CSSProperties;
  isolated?: boolean;
}) {
  const { video, title, description, channel, privacy, altered, madeForKids } = data;
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetId = useId();
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      closeRef.current?.focus();
    } else if (wasOpen.current) {
      titleRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  const handle = channel.handle ? `@${channel.handle}` : channel.name;

  return (
    <PreviewHost
      isolated={isolated}
      maxWidth={320}
      className={className}
      style={{ ...paletteVars(), ...style }}
    >
      <div style={cardStyle}>
        {video && isReadyMedia(video) ? (
          <video src={video.src} autoPlay muted loop playsInline style={coverStyle} />
        ) : (
          <div style={placeholderStyle}>
            <PlayerPlaceholder
              glyph={<ShortsIcon size={48} />}
              label={video ? 'Processing video…' : 'Your Short will appear here'}
              shimmer={video !== null}
            />
          </div>
        )}
        <div style={scrimStyle} />

        <div style={infoStyle}>
          <div style={channelRowStyle}>
            <Avatar url={channel.avatar_url} name={channel.name} size={32} />
            <span style={handleStyle}>{handle}</span>
            <span aria-hidden style={{ ...subscribeStyle, colorScheme: colorSchemeFor(theme) }}>
              Subscribe
            </span>
          </div>
          <button
            ref={titleRef}
            type="button"
            aria-label={title ? undefined : 'Description'}
            aria-expanded={open}
            aria-controls={sheetId}
            onClick={() => setOpen(true)}
            style={titleStyle}
          >
            {title ? (
              <TitleText title={title} hashtagStyle={{ fontWeight: 700 }} />
            ) : (
              <span aria-hidden style={titleSkeletonStyle} />
            )}
          </button>
        </div>

        <div aria-hidden style={railStyle}>
          <RailAction icon={<HeartIcon />} label="Like" />
          <RailAction icon={<CommentIcon />} label={madeForKids ? undefined : '0'} />
          <RailAction icon={<ShareIcon />} label="Share" />
        </div>
        <span aria-hidden style={pivotStyle}>
          <Avatar url={channel.avatar_url} name={channel.name} size={40} radius={6} />
        </span>

        {open ? (
          <div
            id={sheetId}
            role="region"
            aria-label="Description"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setOpen(false);
            }}
            style={sheetStyle}
          >
            <div style={sheetHeaderStyle}>
              <span style={{ fontSize: 16, lineHeight: '22px', fontWeight: 700 }}>Description</span>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close description"
                onClick={() => setOpen(false)}
                style={closeStyle}
              >
                <MdClose size={24} aria-hidden />
              </button>
            </div>
            <div style={sheetBodyStyle}>
              {title ? <p style={sheetTitleStyle}>{title}</p> : null}
              <PrivacyBadge privacy={privacy} style={{ marginTop: 8 }} />
              {description ? (
                <p style={sheetTextStyle}>
                  <CaptionTokens network="youtube" text={description} color={varRef(YT_VAR.link)} />
                </p>
              ) : null}
              {altered ? <AlteredContent style={{ marginTop: 24 }} /> : null}
            </div>
          </div>
        ) : null}
      </div>
    </PreviewHost>
  );
}

function RailAction({ icon, label }: { icon: ReactNode; label?: string }) {
  return (
    <span style={railActionStyle}>
      <span aria-hidden style={railIconStyle}>
        {icon}
      </span>
      <span style={railLabelStyle}>{label}</span>
    </span>
  );
}

const TEXT_SHADOW = 'rgba(0,0,0,0.8) 0 1px 2px';

const cardStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: '9 / 16',
  borderRadius: 12,
  overflow: 'hidden',
  background: '#000',
  color: '#fff',
  colorScheme: 'dark',
  fontFamily: YT_CARD_FONT,
  fontSize: 14,
  lineHeight: '20px',
};

const coverStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

const placeholderStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: 'linear-gradient(180deg, #272727 0%, #0f0f0f 100%)',
  color: 'rgba(255,255,255,0.7)',
};

const scrimStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.6) 100%)',
  pointerEvents: 'none',
};

const infoStyle: CSSProperties = {
  position: 'absolute',
  left: 16,
  right: 64,
  bottom: 16,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 10,
};

const channelRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  maxWidth: '100%',
};

const handleStyle: CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const subscribeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  height: 40,
  padding: '0 16px',
  borderRadius: 20,
  background: 'light-dark(#0f0f0f, #f1f1f1)',
  color: 'light-dark(#f1f1f1, #0f0f0f)',
  fontWeight: 500,
};

const titleStyle: CSSProperties = {
  display: 'block',
  width: 'calc(100% - 20px)',
  padding: 0,
  border: 0,
  background: 'transparent',
  color: '#fff',
  font: 'inherit',
  textAlign: 'left',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
};

const titleSkeletonStyle: CSSProperties = {
  display: 'block',
  width: '72%',
  height: 14,
  margin: '3px 0',
  borderRadius: 4,
  background: 'rgba(255,255,255,0.3)',
};

const railStyle: CSSProperties = {
  position: 'absolute',
  right: 8,
  bottom: 79,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
};

const railActionStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  width: 48,
};

const railIconStyle: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  width: 32,
  height: 32,
  filter: `drop-shadow(${TEXT_SHADOW})`,
};

const pivotStyle: CSSProperties = {
  position: 'absolute',
  right: 12,
  bottom: 27,
};

const railLabelStyle: CSSProperties = {
  minHeight: 16,
  fontSize: 12,
  lineHeight: '16px',
  fontWeight: 500,
  textShadow: TEXT_SHADOW,
};

const sheetStyle: CSSProperties = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  height: '72%',
  display: 'flex',
  flexDirection: 'column',
  background: '#212121',
  borderRadius: '12px 12px 0 0',
  color: varRef(YT_VAR.text),
};

const sheetHeaderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 8px 8px 16px',
  borderBottom: '1px solid rgba(255,255,255,0.1)',
};

const closeStyle: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  width: 40,
  height: 40,
  borderRadius: '50%',
  border: 0,
  background: 'transparent',
  color: 'inherit',
  cursor: 'pointer',
};

const sheetBodyStyle: CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  padding: 16,
  overflowWrap: 'anywhere',
};

const sheetTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  lineHeight: '22px',
  fontWeight: 700,
};

const sheetTextStyle: CSSProperties = {
  margin: '16px 0 0',
  whiteSpace: 'pre-wrap',
};
