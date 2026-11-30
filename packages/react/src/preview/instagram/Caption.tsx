'use client';

import type { CSSProperties } from 'react';

import { ExpandableText } from '../ExpandableText';
import { CaptionTokens } from '../CaptionTokens';
import { IG_VAR, varRef } from './theme';

/**
 * The Instagram caption: a bold `username` prefix then the body, with #hashtags
 * and @mentions in the link color, folded at two lines by the shared "… more".
 */

export function Caption({
  username,
  body,
}: {
  /** Author handle (`Connection.username`, nullable). Omitted when absent. */
  username: string | null;
  body: string;
}) {
  const prefix = username ? `${username} ` : '';

  return (
    <ExpandableText
      text={prefix + body}
      render={(shown) => (
        <>
          {prefix ? (
            <span style={{ fontWeight: 600 }}>{shown.slice(0, prefix.length)}</span>
          ) : null}
          <CaptionTokens
            network="instagram"
            text={shown.slice(prefix.length)}
            color={varRef(IG_VAR.accent)}
          />
        </>
      )}
      lines={2}
      toggleColor={varRef(IG_VAR.muted)}
      style={wrapStyle}
    />
  );
}

const wrapStyle: CSSProperties = {
  padding: '4px 12px 0',
  fontSize: 14,
  lineHeight: 1.4,
  color: varRef(IG_VAR.text),
};
