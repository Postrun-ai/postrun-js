import type { CSSProperties } from 'react';

import { MediaPlaceholder } from '../MediaPlaceholder';
import { linkDomain } from '../link-domain';
import { type ResolvedMedia, isReadyMedia } from '../types';

export interface XLinkCardProps {
  url: string;
  /** The linked page's title. X doesn't print it; it names the image. */
  title: string;
  /** The linked page's image. Our API doesn't unfurl links, so you pass it. */
  image: ResolvedMedia;
}

/** X's link card since late 2023: the page's image at 1.91:1 in a rounded frame
 * with the domain on it, then "From domain" under it. Renders inside
 * `XPreviewRoot`, whose react-tweet theme supplies the colors. */
export function XLinkCard({ url, title, image }: XLinkCardProps) {
  const domain = linkDomain(url);
  if (!domain) {
    return null;
  }

  return (
    <div style={{ paddingTop: 8 }}>
      <div style={frameStyle}>
        {isReadyMedia(image) ? (
          <img src={image.src} alt={title} style={imageStyle} />
        ) : (
          <MediaPlaceholder
            label="Processing media…"
            color="var(--tweet-font-color-secondary)"
            background="var(--tweet-bg-color-hover)"
            shimmer
          />
        )}
        <span style={pillStyle}>{domain}</span>
      </div>
      <div style={sourceStyle}>{`From ${domain}`}</div>
    </div>
  );
}

const frameStyle: CSSProperties = {
  position: 'relative',
  aspectRatio: 1.91,
  overflow: 'hidden',
  border: 'var(--tweet-border)',
  borderRadius: 16,
};

const imageStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  height: '100%',
  objectFit: 'cover',
};

const pillStyle: CSSProperties = {
  position: 'absolute',
  left: 12,
  bottom: 12,
  padding: '2px 4px',
  borderRadius: 4,
  background: 'rgba(0, 0, 0, 0.77)',
  color: '#fff',
  fontSize: 13,
  lineHeight: '16px',
};

const sourceStyle: CSSProperties = {
  paddingTop: 4,
  fontSize: 13,
  lineHeight: '16px',
  color: 'var(--tweet-font-color-secondary)',
};
