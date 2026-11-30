import type { LinkedInPostVariant } from '@postrun/js';
import type { CSSProperties } from 'react';

import { MediaFrame } from '../MediaFrame';
import { linkDomain } from '../link-domain';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';
import { LI_VAR, varRef } from './theme';

/**
 * A LinkedIn article share card (`content_kind: 'article'`) — the link unit
 * LinkedIn renders below the commentary: an optional thumbnail, then a panel with
 * the source domain (muted), the headline (bold), and the optional description.
 * Driven straight from `settings.article`; the thumbnail pixels (resolved from
 * `article.thumbnail_media_id`) are passed in by the host.
 */

/** The article settings shape — derived from the contract, never re-declared. */
type LinkedInArticle = NonNullable<
  NonNullable<LinkedInPostVariant['settings']>['article']
>;

export interface ArticleCardProps {
  article: LinkedInArticle;
  /** Resolved thumbnail pixels (from `article.thumbnail_media_id`), if any. */
  thumbnail?: ReadyMedia;
  /** Drawn over the thumbnail. */
  mediaOverlay?: MediaOverlay;
  /** A click or Enter on the thumbnail. */
  onMediaClick?: MediaClick;
}

export function ArticleCard({ article, thumbnail, mediaOverlay, onMediaClick }: ArticleCardProps) {
  return (
    <div style={cardStyle}>
      {thumbnail ? (
        <MediaFrame
          media={thumbnail}
          frameAspect={THUMB_ASPECT}
          overlay={mediaOverlay}
          onClick={onMediaClick}
        >
          <img src={thumbnail.src} alt={thumbnail.alt ?? ''} style={thumbStyle} />
        </MediaFrame>
      ) : null}
      <div style={metaStyle}>
        <div style={domainStyle}>{linkDomain(article.source) ?? article.source}</div>
        {article.title ? <div style={titleStyle}>{article.title}</div> : null}
        {article.description ? (
          <div style={descStyle}>{article.description}</div>
        ) : null}
      </div>
    </div>
  );
}

const cardStyle: CSSProperties = {
  border: `1px solid ${varRef(LI_VAR.border)}`,
  borderRadius: 8,
  overflow: 'hidden',
};

const THUMB_ASPECT = 1.91;

const thumbStyle: CSSProperties = {
  width: '100%',
  display: 'block',
  aspectRatio: THUMB_ASPECT,
  objectFit: 'cover',
};

const metaStyle: CSSProperties = {
  padding: '8px 12px',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

const domainStyle: CSSProperties = {
  fontSize: 12,
  color: varRef(LI_VAR.muted),
};

const titleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: varRef(LI_VAR.text),
  lineHeight: 1.3,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

const descStyle: CSSProperties = {
  fontSize: 12,
  color: varRef(LI_VAR.muted),
  lineHeight: 1.3,
  display: '-webkit-box',
  WebkitLineClamp: 1,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};
