import type { CSSProperties } from 'react';

import { isReadyMedia } from '../types';
import type { FacebookLink } from './context';
import { FB } from './theme';

/** Facebook's link share: the page's image at 1.91:1 over a grey band with the
 * domain in capitals, the title and the description. */
export function LinkCard({ link }: { link: FacebookLink }) {
  const image = link.image && isReadyMedia(link.image) ? link.image : undefined;
  return (
    <div>
      {image ? (
        <img src={image.src} alt={image.alt ?? ''} style={imageStyle} />
      ) : null}
      <div style={bandStyle}>
        <span style={domainStyle}>{link.domain}</span>
        {link.title ? <span style={titleStyle}>{link.title}</span> : null}
        {link.description ? <span style={descriptionStyle}>{link.description}</span> : null}
      </div>
    </div>
  );
}

function clampLines(lines: number): CSSProperties {
  return {
    display: '-webkit-box',
    WebkitLineClamp: lines,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  };
}

const imageStyle: CSSProperties = {
  display: 'block',
  width: '100%',
  aspectRatio: 1.91,
  objectFit: 'cover',
};

const bandStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  padding: '10px 12px',
  background: FB.surface,
};

const domainStyle: CSSProperties = {
  fontSize: 13,
  lineHeight: '16px',
  textTransform: 'uppercase',
  color: FB.muted,
};

const titleStyle: CSSProperties = {
  ...clampLines(2),
  fontSize: 17,
  fontWeight: 600,
  lineHeight: '22px',
  color: FB.text,
};

const descriptionStyle: CSSProperties = {
  ...clampLines(1),
  fontSize: 15,
  lineHeight: '20px',
  color: FB.muted,
};
