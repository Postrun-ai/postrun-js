import { useState } from 'react';
import type { CSSProperties } from 'react';
import { IoPlay } from 'react-icons/io5';

import { MediaFrame } from '../MediaFrame';
import type { ReadyMedia } from '../types';
import { useFacebookPreview } from './context';
import { FILL } from './theme';

const COVER_ASPECT = 16 / 9;

/** A feed video as Facebook shows it before play: its first frame at 16:9, a
 * play button, and its length once the browser has read it. */
export function VideoCover({ video }: { video: ReadyMedia }) {
  const { mediaOverlay, onMediaClick } = useFacebookPreview();
  const [seconds, setSeconds] = useState<number>();

  return (
    <MediaFrame
      media={video}
      frameAspect={COVER_ASPECT}
      overlay={mediaOverlay}
      onClick={onMediaClick}
      style={{ aspectRatio: COVER_ASPECT, background: '#000' }}
    >
      <video
        src={video.src}
        preload="metadata"
        muted
        playsInline
        onLoadedMetadata={(event) => setSeconds(event.currentTarget.duration)}
        style={FILL}
      />
      <PlayButton />
      {seconds && Number.isFinite(seconds) ? (
        <span style={durationStyle}>{formatDuration(seconds)}</span>
      ) : null}
    </MediaFrame>
  );
}

export function PlayButton() {
  return (
    <span style={playStyle} aria-hidden>
      <IoPlay size={28} />
    </span>
  );
}

function formatDuration(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const playStyle: CSSProperties = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 64,
  height: 64,
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(0, 0, 0, 0.45)',
  color: '#fff',
  pointerEvents: 'none',
};

const durationStyle: CSSProperties = {
  position: 'absolute',
  right: 12,
  bottom: 12,
  padding: '2px 6px',
  borderRadius: 4,
  background: 'rgba(0, 0, 0, 0.6)',
  color: '#fff',
  fontSize: 12,
  fontWeight: 600,
  lineHeight: '16px',
  pointerEvents: 'none',
};
