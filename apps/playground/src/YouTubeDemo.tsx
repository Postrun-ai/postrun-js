import { useState } from 'react';

import { YouTubePostPreview, type YouTubeTheme } from '@preview/youtube';

import { MEDIA, YT_SAMPLES, channel } from './samples-youtube';

const ALL = 'all';
const WIDTHS = [512, 430, 358] as const;

export function YouTubeDemo() {
  const [sampleId, setSampleId] = useState(ALL);
  const [theme, setTheme] = useState<YouTubeTheme>('light');
  const [width, setWidth] = useState<(typeof WIDTHS)[number]>(512);

  const shown = sampleId === ALL ? YT_SAMPLES : YT_SAMPLES.filter((s) => s.id === sampleId);

  return (
    <>
      <div className="group">
        <div className="group-label">State</div>
        <div className="seg">
          {[{ id: ALL, label: 'All' }, ...YT_SAMPLES].map((s) => (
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
        <div className="group-label">Theme · width</div>
        <div className="seg">
          {(['light', 'dark'] as const).map((t) => (
            <button
              key={t}
              className={t === theme ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setTheme(t)}
            >
              {t}
            </button>
          ))}
          {WIDTHS.map((w) => (
            <button
              key={w}
              className={w === width ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setWidth(w)}
            >
              {w}px
            </button>
          ))}
        </div>
      </div>

      <div className={theme === 'light' ? 'stage stage-light' : 'stage'}>
        {shown.map((s) => (
          <figure key={s.id} data-sample={s.id} style={{ margin: 0, width }}>
            <figcaption className="group-label">{s.label}</figcaption>
            <YouTubePostPreview
              variant={s.variant}
              connection={channel}
              media={MEDIA}
              postType={s.postType}
              theme={theme}
            />
          </figure>
        ))}
      </div>
    </>
  );
}
