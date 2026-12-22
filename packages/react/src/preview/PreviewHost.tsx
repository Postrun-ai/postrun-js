'use client';

import type { CSSProperties, ReactNode } from 'react';
import { createProxy } from 'react-shadow';

// Named import on purpose: react-shadow is CommonJS in Node, where its default import is the whole module.
// Its types are an index signature, so `div` reads as possibly undefined.
const ShadowDiv = createProxy({}, 'core', ({ children }) => children).div ?? missingHost();

function missingHost(): never {
  throw new Error('react-shadow did not provide a div host');
}

interface PreviewHostProps {
  isolated?: boolean;
  maxWidth?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function PreviewHost({
  isolated = true,
  maxWidth,
  className,
  style,
  children,
}: PreviewHostProps) {
  const hostStyle = maxWidth ? { width: '100%', maxWidth, ...style } : style;
  if (!isolated) {
    return (
      <div data-pr-preview="" className={className} style={hostStyle}>
        {children}
      </div>
    );
  }
  return (
    <ShadowDiv data-pr-preview="" className={className} style={hostStyle}>
      <div style={ISOLATED}>
        <style>{PREFLIGHT_CSS}</style>
        {children}
      </div>
    </ShadowDiv>
  );
}

// `all` never resets custom properties, so `--pr-*` overrides set on the host still reach the card.
const BASE: CSSProperties = {
  all: 'initial',
  display: 'block',
  colorScheme: 'inherit',
};

const DASHBOARD_TYPOGRAPHY: CSSProperties = {
  fontSize: 14,
  lineHeight: 'calc(1.25 / 0.875)',
  letterSpacing: '-0.096px',
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
  textRendering: 'optimizeLegibility',
  fontFeatureSettings: '"calt", "cv11", "rlig"',
  tabSize: 4,
};

const ISOLATED: CSSProperties = { ...BASE, ...DASHBOARD_TYPOGRAPHY };

const PREFLIGHT_CSS = `*, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0; border: 0 solid; }
img, svg, video { display: block; vertical-align: middle; }
img, video { max-width: 100%; height: auto; }
button, input, textarea { font: inherit; font-feature-settings: inherit; letter-spacing: inherit; color: inherit; background-color: transparent; border-radius: 0; }
a { color: inherit; text-decoration: inherit; }
b, strong { font-weight: bolder; }`;
