import type { CSSProperties } from 'react';
import type { IconType } from 'react-icons';
import { LuForward, LuMessageCircle, LuThumbsUp } from 'react-icons/lu';

import { FB } from './theme';

const ACTIONS: { label: string; Icon: IconType; mirrored?: boolean }[] = [
  { label: 'Like', Icon: LuThumbsUp },
  { label: 'Comment', Icon: LuMessageCircle, mirrored: true },
  { label: 'Share', Icon: LuForward },
];

/** Like, Comment and Share. A post that isn't out yet has no counts, so none
 * are ever drawn. */
export function Actions() {
  return (
    <div style={{ padding: '0 16px' }}>
      <div role="group" aria-label="Post actions" style={rowStyle}>
        {ACTIONS.map(({ label, Icon, mirrored }) => (
          <span key={label} style={itemStyle}>
            <Icon
              size={20}
              strokeWidth={1.75}
              aria-hidden
              style={mirrored ? { transform: 'scaleX(-1)' } : undefined}
            />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: 44,
  borderTop: `1px solid ${FB.divider}`,
};

const itemStyle: CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  color: FB.muted,
  fontSize: 15,
  fontWeight: 600,
  lineHeight: '20px',
};
