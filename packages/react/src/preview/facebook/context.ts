import { createPreviewContext } from '../context';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { FacebookPreviewVariant, ReadyMedia, ResolvedMedia } from '../types';


/** What the linked page says about itself. Our API doesn't unfurl links, so the
 * host fetches it and passes it in. */
export interface FacebookLinkPreview {
  title: string;
  description?: string;
  image?: ResolvedMedia;
}

export interface FacebookLink extends Partial<FacebookLinkPreview> {
  domain: string;
}

export interface FacebookAuthor {
  name: string;
  avatar_url?: string | null;
}

/** What every Facebook part renders from: read it in your own parts with
 * `useFacebookPreview()`. */
export interface FacebookPreviewData {
  variant: FacebookPreviewVariant;
  author: FacebookAuthor;
  time: string;
  /** The attached media whose Facebook rendition is ready to show. */
  media: readonly ReadyMedia[];
  /** Media is attached, but none of it has a Facebook rendition yet. */
  mediaPending: boolean;
  /** A vertical video: Facebook publishes it as a Reel. */
  isReel: boolean;
  /** The link card, only on a post without media (Facebook drops it otherwise). */
  link?: FacebookLink;
  mediaOverlay?: MediaOverlay;
  onMediaClick?: MediaClick;
}

export const [FacebookPreviewProvider, useFacebookPreview] =
  createPreviewContext<FacebookPreviewData>('FacebookPreviewRoot');
