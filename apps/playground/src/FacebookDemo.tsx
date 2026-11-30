import { useState } from 'react';
import type { CSSProperties } from 'react';

import { FacebookPostPreview, type FacebookTheme } from '@preview/facebook';
import type { MediaOverlay } from '@preview/media-overlay';
import { XPreviewActions, XPreviewBody, XPreviewHeader, XPreviewRoot } from '@preview/x';
import { XLinkCard } from '@preview/x/XLinkCard';

import { FB_SAMPLES, LINK_IMAGE, LINK_PREVIEW, connection } from './samples-facebook';

const ALL = 'all';
const PINNED = new Set(['med_fb_tall', 'med_fb_2', 'med_fb_video', 'med_fb_reel']);

const pins: MediaOverlay = (media) =>
  PINNED.has(media.id) ? <span style={pinStyle}>D</span> : null;

export function FacebookDemo() {
  const [sampleId, setSampleId] = useState(ALL);
  const [theme, setTheme] = useState<FacebookTheme>('light');
  const [overlay, setOverlay] = useState(true);
  const [clicked, setClicked] = useState<string>();

  const shown = sampleId === ALL ? FB_SAMPLES : FB_SAMPLES.filter((s) => s.id === sampleId);

  return (
    <>
      <div className="group">
        <div className="group-label">Post kind</div>
        <div className="seg">
          {[{ id: ALL, label: 'All' }, ...FB_SAMPLES].map((s) => (
            <button
              key={s.id}
              className={s.id === sampleId ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setSampleId(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="group">
        <div className="group-label">Theme</div>
        <div className="seg">
          {(['light', 'dark', 'auto', 'inherit'] as const).map((t) => (
            <button
              key={t}
              className={t === theme ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setTheme(t)}
            >
              {t}
            </button>
          ))}
          <button className={overlay ? 'seg-btn active' : 'seg-btn'} onClick={() => setOverlay(!overlay)}>
            Pins
          </button>
        </div>
      </div>

      <div className="group-label">{clicked ? `Clicked ${clicked}` : 'Click a photo or video'}</div>

      <div className={theme === 'dark' ? 'stage' : 'stage stage-light'}>
        {shown.map((sample) => (
          <FacebookPostPreview
            key={sample.id}
            variant={sample.variant}
            connection={connection}
            media={sample.media}
            linkPreview={LINK_PREVIEW}
            theme={theme}
            hideCounts
            mediaOverlay={overlay ? pins : undefined}
            onMediaClick={(media) => setClicked(media.id)}
          />
        ))}
      </div>
    </>
  );
}

/** The X link-card part inside X's frame, for comparing with the Paper row. */
export function XLinkCardDemo() {
  const [dark, setDark] = useState(false);
  return (
    <>
      <div className="group">
        <div className="seg">
          <button className="seg-btn active" onClick={() => setDark(!dark)}>
            {dark ? 'dark' : 'light'}
          </button>
        </div>
      </div>
      <div className={dark ? 'stage' : 'stage stage-light'}>
        <XPreviewRoot
          variant={{
            platform: 'x',
            body: 'The winter menu is here: cardamom buns, a maple oat latte and an iced pour-over for the brave. embercoffee.com/menu',
          }}
          connection={{ ...connection, platform: 'x' }}
          theme={dark ? 'dark' : 'light'}
          style={{ width: '100%', maxWidth: 480 }}
        >
          <XPreviewHeader />
          <XPreviewBody />
          <XLinkCard url="https://embercoffee.com/menu" title={LINK_PREVIEW.title} image={LINK_IMAGE} />
          <XPreviewActions />
        </XPreviewRoot>
      </div>
    </>
  );
}

const pinStyle: CSSProperties = {
  position: 'absolute',
  left: '45%',
  top: '38%',
  width: 26,
  height: 26,
  borderRadius: '50% 50% 50% 0',
  border: '3px solid #fff',
  background: '#d9c8ff',
  color: '#111',
  fontSize: 12,
  fontWeight: 700,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
};
