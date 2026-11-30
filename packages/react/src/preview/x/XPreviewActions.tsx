import type { CSSProperties } from 'react';
import type { IconType } from 'react-icons';
import {
  LuBookmark,
  LuChartNoAxesColumn,
  LuHeart,
  LuMessageCircle,
  LuRepeat2,
  LuUpload,
} from 'react-icons/lu';

/**
 * X's feed action row as icons only: reply, repost, like and views spread
 * across, bookmark and share together on the right. No counts and no links: a
 * draft has neither. Colored by react-tweet's variable, so it follows the theme.
 */

interface Action {
  label: string;
  Icon: IconType;
}

const SPREAD: Action[] = [
  { label: 'Reply', Icon: LuMessageCircle },
  { label: 'Repost', Icon: LuRepeat2 },
  { label: 'Like', Icon: LuHeart },
  { label: 'Views', Icon: LuChartNoAxesColumn },
];

const GROUPED: Action[] = [
  { label: 'Bookmark', Icon: LuBookmark },
  { label: 'Share', Icon: LuUpload },
];

export function XPreviewActions() {
  return (
    <div role="group" aria-label="Post actions" style={ROW}>
      {SPREAD.map(actionIcon)}
      <div style={GROUP}>{GROUPED.map(actionIcon)}</div>
    </div>
  );
}

function actionIcon({ label, Icon }: Action) {
  return <Icon key={label} size={18} strokeWidth={1.75} role="img" aria-label={label} />;
}

const ROW: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginTop: 12,
  color: 'var(--tweet-font-color-secondary, #536471)',
};

const GROUP: CSSProperties = { display: 'flex', gap: 12 };
