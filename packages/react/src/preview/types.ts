import type {
  Connection,
  FacebookPagePostVariantInput,
  InstagramPostVariantInput,
  LinkedInPostVariantInput,
  MediaKind,
  PostVariant,
  PostVariantInput,
  TikTokPostVariantInput,
  XPostVariantInput,
  YouTubePostVariantInput,
} from '@postrun/js';

import type { VariantMediaRef } from './media-resolver';

/**
 * What a preview's `variant` prop accepts: only what the cards read. A draft
 * (`PostVariantInput`), a fetched variant, a half-built draft, or a fetched
 * variant with new draft media all fit. Publish-only fields such as
 * `connection_id` and LinkedIn's `visibility` (the card defaults it to `PUBLIC`)
 * are not required. `platform` stays so one network's variant can't be handed to
 * another network's preview. Fetched media carries its asset inline; draft media
 * is resolved by id against the `media` prop.
 */
type PreviewVariant<V extends PostVariantInput> = {
  platform: V['platform'];
  body?: PostVariant['body'];
  media?: readonly VariantMediaRef[];
  settings?: V['settings'];
};

export type XPreviewVariant = PreviewVariant<XPostVariantInput>;
export type LinkedInPreviewVariant = PreviewVariant<LinkedInPostVariantInput>;
export type TikTokPreviewVariant = PreviewVariant<TikTokPostVariantInput>;
export type InstagramPreviewVariant = PreviewVariant<InstagramPostVariantInput>;
export type FacebookPreviewVariant = PreviewVariant<FacebookPagePostVariantInput>;
/** A fetched YouTube variant also carries its server-derived `post_type`, which
 * picks the Short or the long-form layout. */
export type YouTubePreviewVariant = PreviewVariant<YouTubePostVariantInput> & {
  post_type?: PostVariant['post_type'];
};

/**
 * The author a preview header renders. It is DERIVED from the SDK `Connection`
 * (the system of record for who's posting) — the card reads `avatar_url`,
 * `username`, and `external_account_name` straight off it, so the header can't
 * drift from the connection. Pass the whole connection; the card picks what it
 * needs.
 *
 * The two things our API does NOT store on a connection are presentation extras
 * a customer may supply via the preview's own props: a `verified` badge and a
 * LinkedIn `headline`. Everything else comes from the connection.
 */
export type PreviewConnection = Pick<
  Connection,
  'platform' | 'username' | 'avatar_url' | 'external_account_name'
>;

/** The media kinds a social preview can render (documents are not previewable
 * here) — derived from the SDK's `MediaKind`, never re-listed. */
export type PreviewMediaKind = Extract<MediaKind, 'image' | 'video' | 'gif'>;

/**
 * One media item resolved for rendering — the shared shape every platform card's
 * renderer consumes. Produced by `resolveVariantMedia` straight from the SDK
 * `Media`; pixels come from the per-platform rendition `url`, never a
 * local `File`.
 *
 * `state` is honest: a `ready` item has its `src` (the rendition URL); a
 * `processing` item has NO `src` (the asset or its rendition isn't ready) and the
 * card shows the shared "Processing media…" placeholder in its place.
 */
export type ResolvedMedia =
  | {
      /** The media asset's id: what a host keys overlays and clicks by. */
      id: string;
      kind: PreviewMediaKind;
      state: 'ready';
      src: string;
      width?: number;
      height?: number;
      alt?: string;
    }
  | {
      id: string;
      kind: PreviewMediaKind;
      state: 'processing';
      src?: undefined;
      width?: number;
      height?: number;
      alt?: string;
    };

/** A resolved item that has pixels — the `ready` member of {@link ResolvedMedia}
 * (so `src` is guaranteed). Renderers that draw actual media take this; the
 * card decides up front whether to render pixels or the processing placeholder. */
export type ReadyMedia = Extract<ResolvedMedia, { state: 'ready' }>;

/** Narrow a resolved item to its ready (has-pixels) form. */
export function isReadyMedia(item: ResolvedMedia): item is ReadyMedia {
  return item.state === 'ready';
}

