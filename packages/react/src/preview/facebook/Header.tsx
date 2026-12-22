import type { CSSProperties } from 'react';
import { LuEllipsis, LuGlobe } from 'react-icons/lu';

import { useAvatarSrc } from '../avatar-src';
import { useFacebookPreview } from './context';
import { FB } from './theme';

const PLACEHOLDER_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">' +
      '<circle cx="20" cy="20" r="20" fill="#bcc0c4"/></svg>',
  );

export function Avatar({ src, size }: { src?: string | null; size: number }) {
  const avatar = useAvatarSrc(src);
  return (
    <img
      src={avatar.src ?? PLACEHOLDER_AVATAR}
      onError={avatar.onError}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
    />
  );
}

/** The Page's avatar and name, "Just now · 🌐", and the "…" menu. */
export function Header() {
  const { author, time } = useFacebookPreview();
  return (
    <div style={rowStyle}>
      <div style={identityStyle}>
        <Avatar src={author.avatar_url} size={40} />
        <div style={{ minWidth: 0 }}>
          <div style={nameStyle}>{author.name}</div>
          <div style={metaStyle}>
            <span style={{ whiteSpace: 'pre' }}>{`${time} · `}</span>
            <LuGlobe size={12} strokeWidth={2} aria-label="Public" role="img" />
          </div>
        </div>
      </div>
      <LuEllipsis size={20} strokeWidth={3} aria-hidden style={{ color: FB.muted, flexShrink: 0 }} />
    </div>
  );
}

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: '12px 16px',
};

const identityStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
};

const nameStyle: CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  lineHeight: '20px',
  color: FB.text,
};

const metaStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  fontSize: 13,
  lineHeight: '16px',
  color: FB.muted,
};
