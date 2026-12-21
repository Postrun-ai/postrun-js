import type { CSSProperties } from 'react';

export function Avatar({
  url,
  name,
  size,
  radius = '50%',
}: {
  url: string | null;
  name: string;
  size: number;
  radius?: number | string;
}) {
  const style: CSSProperties = {
    width: size,
    height: size,
    borderRadius: radius,
    objectFit: 'cover',
    flexShrink: 0,
    display: 'block',
  };
  if (url) {
    return <img src={url} alt="" style={style} />;
  }
  return (
    <span
      aria-hidden
      style={{
        ...style,
        display: 'grid',
        placeItems: 'center',
        background: '#c4302b',
        color: '#fff',
        fontSize: size * 0.45,
        fontWeight: 500,
      }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
