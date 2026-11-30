import { useState } from 'react';

import { XPostPreview } from '@preview/x';

import { useDemoSlots } from './demo-slots';
import { X_SAMPLES, connection } from './samples-x';

type XTheme = 'light' | 'dark' | 'auto' | 'inherit';

export function XDemo() {
  const [sampleId, setSampleId] = useState(X_SAMPLES[0]!.id);
  const [theme, setTheme] = useState<XTheme>('inherit');
  const slots = useDemoSlots();

  const sample = X_SAMPLES.find((s) => s.id === sampleId) ?? X_SAMPLES[0]!;

  return (
    <>
      <div className="group">
        <div className="group-label">Post kind</div>
        <div className="seg">
          {X_SAMPLES.map((s) => (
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
        </div>
      </div>

      {slots.controls}

      <pre className="json">{JSON.stringify(sample.variant, null, 2)}</pre>

      <div {...slots.stageProps}>
        <XPostPreview
          {...slots.cardProps}
          variant={sample.variant}
          connection={connection}
          media={sample.media}
          verified
          quotedTweet={sample.quotedTweet}
          replyToHandle={sample.replyToHandle}
          theme={theme}
          style={{ width: 400 }}
        />
      </div>
    </>
  );
}
