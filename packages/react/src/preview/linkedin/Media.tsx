import { MediaFrame, naturalAspect } from '../MediaFrame';
import type { MediaClick, MediaOverlay } from '../media-overlay';
import type { ReadyMedia } from '../types';
import { ImageMosaic } from './ImageMosaic';

/**
 * The media area of a LinkedIn post (v1: images + video). A post carries either
 * a video or images; a video wins if present and renders as a playable element,
 * otherwise the image mosaic. Edge-to-edge, like the feed.
 */

export interface MediaProps {
  media: readonly ReadyMedia[];
  overlay?: MediaOverlay;
  onClick?: MediaClick;
}

/** The video keeps its own controls, so its clicks are not media clicks. */
function VideoTile({ item, overlay }: { item: ReadyMedia; overlay?: MediaOverlay }) {
  const aspect = naturalAspect(item);
  return (
    <MediaFrame media={item} frameAspect={aspect ?? 1} overlay={overlay}>
      <video
        src={item.src}
        controls
        style={{ width: '100%', display: 'block', background: '#000', aspectRatio: aspect }}
      />
    </MediaFrame>
  );
}

export function Media({ media, overlay, onClick }: MediaProps) {
  if (media.length === 0) {
    return null;
  }

  const video = media.find(
    (item) => item.kind === 'video' || item.kind === 'gif',
  );
  if (video) {
    return <VideoTile item={video} overlay={overlay} />;
  }

  const images = media.filter((item) => item.kind === 'image');
  return <ImageMosaic media={images} overlay={overlay} onClick={onClick} />;
}
