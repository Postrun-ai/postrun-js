import type { CSSProperties } from 'react';
import type { IconType } from 'react-icons';
import { LuMessageSquare, LuRepeat2, LuSend, LuThumbsUp } from 'react-icons/lu';

import { LI_VAR, varRef } from './theme';

/**
 * The static LinkedIn action bar: Like, Comment, Repost and Send, as icons with
 * their words and no fabricated counts (a draft has none). In a narrow card
 * each icon sits over a 12px word, as in LinkedIn's app, so "Send" never clips.
 */

const NARROW_CARD_PX = 400;

const ACTION_CSS = `[data-pr-li-action] {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  min-height: 44px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: ${varRef(LI_VAR.muted)};
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
}
@container (max-width: ${NARROW_CARD_PX}px) {
  [data-pr-li-action] {
    flex-direction: column;
    gap: 2px;
    padding: 6px 0;
    font-size: 12px;
    line-height: 16px;
  }
}`;

const ROW: CSSProperties = {
  display: 'flex',
  containerType: 'inline-size',
  borderTop: `1px solid ${varRef(LI_VAR.border)}`,
  marginTop: 8,
  padding: '4px 8px',
};

const ACTIONS: { label: string; Icon: IconType }[] = [
  { label: 'Like', Icon: LuThumbsUp },
  { label: 'Comment', Icon: LuMessageSquare },
  { label: 'Repost', Icon: LuRepeat2 },
  { label: 'Send', Icon: LuSend },
];

export function EngagementBar() {
  return (
    <>
      <style>{ACTION_CSS}</style>
      <div role="group" aria-label="Post actions" style={ROW}>
        {ACTIONS.map(({ label, Icon }) => (
          <span key={label} data-pr-li-action="">
            <Icon size={20} strokeWidth={1.75} aria-hidden />
            {label}
          </span>
        ))}
      </div>
    </>
  );
}
