import type { CSSProperties, ReactNode } from 'react';

export function PlayerPlaceholder({
  glyph,
  label,
  shimmer,
}: {
  glyph: ReactNode;
  label: string;
  shimmer: boolean;
}) {
  return (
    <div style={fillStyle}>
      {shimmer ? (
        <>
          <style>{SHIMMER_CSS}</style>
          <div className="pr-yt-shimmer" style={shimmerStyle} />
        </>
      ) : null}
      <span style={{ position: 'relative', display: 'grid' }}>{glyph}</span>
      <span style={labelStyle}>{label}</span>
    </div>
  );
}

const SHIMMER_CSS =
  '@keyframes pr-yt-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}' +
  '.pr-yt-shimmer{animation:pr-yt-shimmer 1.4s ease-in-out infinite}' +
  '@media (prefers-reduced-motion:reduce){.pr-yt-shimmer{animation:none}}';

const fillStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  overflow: 'hidden',
};

const labelStyle: CSSProperties = {
  position: 'relative',
  fontSize: 14,
  lineHeight: '20px',
};

const shimmerStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  background:
    'linear-gradient(90deg, transparent 0%, color-mix(in srgb, currentColor 10%, transparent) 50%, transparent 100%)',
  backgroundSize: '200% 100%',
};
