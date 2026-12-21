import { useState } from 'react';

import { FacebookDemo, XLinkCardDemo } from './FacebookDemo';
import { InstagramDemo } from './InstagramDemo';
import { LinkedInDemo } from './LinkedInDemo';
import { TikTokDemo } from './TikTokDemo';
import { XDemo } from './XDemo';
import { YouTubeDemo } from './YouTubeDemo';

const NETWORKS = [
  { key: 'tiktok', label: 'TikTok', Demo: TikTokDemo },
  { key: 'linkedin', label: 'LinkedIn', Demo: LinkedInDemo },
  { key: 'x', label: 'X', Demo: XDemo },
  { key: 'instagram', label: 'Instagram', Demo: InstagramDemo },
  { key: 'facebook', label: 'Facebook', Demo: FacebookDemo },
  { key: 'xlink', label: 'X link card', Demo: XLinkCardDemo },
  { key: 'youtube', label: 'YouTube', Demo: YouTubeDemo },
] as const;

type Network = (typeof NETWORKS)[number]['key'];

export function App() {
  const [network, setNetwork] = useState<Network>('tiktok');
  const { Demo } = NETWORKS.find((n) => n.key === network) ?? NETWORKS[0];

  return (
    <div className="page">
      <header className="topbar">
        <h1 className="title">Postrun · Preview Playground</h1>
        <div className="seg">
          {NETWORKS.map(({ key, label }) => (
            <button
              key={key}
              className={key === network ? 'seg-btn active' : 'seg-btn'}
              onClick={() => setNetwork(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="content">
        <Demo />
      </main>
    </div>
  );
}
