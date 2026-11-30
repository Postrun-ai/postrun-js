import { useState } from 'react';

import { LinkedInPostPreview } from '@preview/linkedin';
import type { LinkedInTheme } from '@preview/linkedin/theme';

import { useDemoSlots } from './demo-slots';
import { HEADLINE, LI_SAMPLES, connection } from './samples-linkedin';

export function LinkedInDemo() {
  const [sampleId, setSampleId] = useState(LI_SAMPLES[0]!.id);
  const [theme, setTheme] = useState<LinkedInTheme>('inherit');
  const slots = useDemoSlots();

  const sample = LI_SAMPLES.find((s) => s.id === sampleId) ?? LI_SAMPLES[0]!;

  return (
    <>
      <div className="group">
        <div className="group-label">Content kind</div>
        <div className="seg">
          {LI_SAMPLES.map((s) => (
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
        <LinkedInPostPreview
          {...slots.cardProps}
          variant={sample.variant}
          connection={connection}
          media={sample.media}
          headline={HEADLINE}
          verified
          theme={theme}
        />
      </div>
    </>
  );
}
