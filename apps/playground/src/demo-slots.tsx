import { useState } from 'react';
import type { CSSProperties } from 'react';

import type { ResolvedMedia } from '@preview/types';

type Scheme = 'light' | 'dark';

/**
 * The host-side controls every card demo shares: the host page's color-scheme
 * (what `theme="inherit"` follows), a pin overlay on each photo, `hideCounts`,
 * and the last media click.
 */
export function useDemoSlots() {
  const [host, setHost] = useState<Scheme>('light');
  const [pins, setPins] = useState(true);
  const [hideCounts, setHideCounts] = useState(true);
  const [clicked, setClicked] = useState<string | null>(null);

  const cardProps = {
    hideCounts,
    mediaOverlay: pins ? pinOverlay : undefined,
    onMediaClick: (media: ResolvedMedia) => setClicked(media.id),
  };

  const stageProps = {
    className: host === 'light' ? 'stage stage-light' : 'stage',
    style: { colorScheme: host },
  };

  const controls = (
    <div className="group">
      <div className="group-label">Host page · slots</div>
      <div className="seg">
        {(['light', 'dark'] as const).map((scheme) => (
          <button
            key={scheme}
            className={scheme === host ? 'seg-btn active' : 'seg-btn'}
            onClick={() => setHost(scheme)}
          >
            host {scheme}
          </button>
        ))}
        <button className={pins ? 'seg-btn active' : 'seg-btn'} onClick={() => setPins(!pins)}>
          pins
        </button>
        <button
          className={hideCounts ? 'seg-btn active' : 'seg-btn'}
          onClick={() => setHideCounts(!hideCounts)}
        >
          hideCounts
        </button>
      </div>
      <div className="group-label" style={{ marginTop: 8 }}>
        {clicked ? `Clicked ${clicked}` : 'Click a photo'}
      </div>
    </div>
  );

  return { cardProps, stageProps, controls };
}

/** A pin at 30% / 40% of the whole photo, and the photo's outline (cropped by
 * the frame), so every crop can be checked against the same spot. */
function pinOverlay(media: ResolvedMedia) {
  return (
    <>
      <div style={outlineStyle} />
      <span style={pinStyle} title={media.id}>
        1
      </span>
    </>
  );
}

const outlineStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  outline: '2px dashed rgba(255, 214, 10, 0.9)',
  outlineOffset: -2,
  pointerEvents: 'none',
};

const pinStyle: CSSProperties = {
  position: 'absolute',
  left: '30%',
  top: '40%',
  width: 24,
  height: 24,
  transform: 'translate(-50%, -50%)',
  borderRadius: '50%',
  background: '#ffd60a',
  color: '#111',
  fontSize: 12,
  fontWeight: 700,
  display: 'grid',
  placeItems: 'center',
  boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
};
