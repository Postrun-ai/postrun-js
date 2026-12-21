import type { YouTubePrivacyStatus } from '@postrun/js';
import { Fragment } from 'react';
import type { CSSProperties } from 'react';
import { MdLink, MdLockOutline } from 'react-icons/md';

import { tokenizeCaption } from '../tokenize-caption';
import { YT_VAR, varRef } from './theme';

export function TitleText({ title, hashtagStyle }: { title: string; hashtagStyle: CSSProperties }) {
  return tokenizeCaption('youtube', title).map((token, i) =>
    token.kind === 'hashtag' ? (
      <span key={i} style={hashtagStyle}>
        {token.value}
      </span>
    ) : (
      <Fragment key={i}>{token.value}</Fragment>
    ),
  );
}

const PRIVACY_BADGE = {
  unlisted: { label: 'Unlisted', Icon: MdLink },
  private: { label: 'Private', Icon: MdLockOutline },
} as const;

export function PrivacyBadge({
  privacy,
  style,
}: {
  privacy: YouTubePrivacyStatus | undefined;
  style?: CSSProperties;
}) {
  if (privacy !== 'unlisted' && privacy !== 'private') {
    return null;
  }
  const { label, Icon } = PRIVACY_BADGE[privacy];
  return (
    <div style={style}>
      <span style={badgeStyle}>
        <Icon size={16} aria-hidden />
        {label}
      </span>
    </div>
  );
}

export function AlteredContent({ style }: { style?: CSSProperties }) {
  return (
    <section aria-label="How this was made" style={style}>
      <p style={sectionTitleStyle}>How this was made</p>
      <p style={{ margin: '12px 0 0', fontWeight: 500 }}>Altered or synthetic content</p>
      <p style={{ margin: 0, color: varRef(YT_VAR.muted) }}>
        Sound or visuals were significantly edited or digitally generated.
      </p>
    </section>
  );
}

const badgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '2px 6px 2px 4px',
  borderRadius: 4,
  background: varRef(YT_VAR.chip),
  color: varRef(YT_VAR.muted),
  fontSize: 12,
  lineHeight: '18px',
  fontWeight: 500,
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 20,
  lineHeight: '28px',
  fontWeight: 700,
};
