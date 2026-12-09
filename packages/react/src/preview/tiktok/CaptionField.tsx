'use client';

import type { UsageCounter } from '@postrun/js';
import { useId } from 'react';
import type { CSSProperties } from 'react';

import { TT_VAR, varRef } from './theme';

/**
 * The editable TikTok caption: it stays editable up to the moment of posting, and
 * it two-way binds to the live preview (type → the card overlay updates).
 * Controlled: the host owns the value and passes the caption counter from
 * `POST /v1/posts/validate`, which counts the caption and picks its cap (a video
 * and a photo post differ), so this field holds no limit of its own.
 */
export interface TikTokCaptionFieldProps {
  /** The caption text (controlled). */
  value: string;
  /** Fired on every edit — keep your variant `body` in sync with this. */
  onChange: (value: string) => void;
  /** The caption counter: `usage.body` of this variant's entry in
   * `POST /v1/posts/validate`'s `variants`. Omit it (or pass null) until the
   * first verdict; the field then shows no count. */
  usage?: UsageCounter | null;
  /** The caption changed since `usage` was measured: the count is shown as
   * re-checking and never flags the caption over its cap. */
  stale?: boolean;
  /** Placeholder shown when empty. */
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
}

export function TikTokCaptionField({
  value,
  onChange,
  usage = null,
  stale = false,
  placeholder = 'Describe your post…',
  className,
  style,
}: TikTokCaptionFieldProps) {
  const id = useId();
  const over = usage !== null && !stale && usage.used > usage.max;

  return (
    <div className={className} style={{ ...wrapStyle, ...style }}>
      <div style={labelRowStyle}>
        <label htmlFor={id} style={labelStyle}>
          Caption
        </label>
        {usage === null ? null : (
          <span
            style={{
              ...countStyle,
              color: over ? varRef(TT_VAR.accent) : varRef(TT_VAR.muted),
              opacity: stale ? 0.6 : 1,
            }}
          >
            {usage.used.toLocaleString()} / {usage.max.toLocaleString()}
            {stale ? ' · checking…' : null}
          </span>
        )}
      </div>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={4}
        aria-invalid={over}
        style={{
          ...textareaStyle,
          borderColor: over ? varRef(TT_VAR.accent) : varRef(TT_VAR.border),
        }}
      />
    </div>
  );
}

const wrapStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
};

const labelRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
};

const labelStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: 'inherit',
};

const countStyle: CSSProperties = {
  fontSize: 12,
  fontVariantNumeric: 'tabular-nums',
};

const textareaStyle: CSSProperties = {
  width: '100%',
  resize: 'vertical',
  background: 'transparent',
  color: 'inherit',
  border: '1px solid rgba(255,255,255,0.14)',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 14,
  lineHeight: 1.4,
  fontFamily: 'inherit',
  outline: 'none',
  boxSizing: 'border-box',
};
