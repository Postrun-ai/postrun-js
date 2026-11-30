'use client';

import { Fragment } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { ExpandableText } from '../ExpandableText';
import { type CaptionToken, tokenizeCaption } from '../tokenize-caption';

/**
 * The LinkedIn post body: entity-highlighted text folded at LinkedIn's three
 * lines behind an inline "… more". Hashtags, URLs, and supplied @mention names
 * render in the accent color, exactly as they appear in-feed.
 */

export interface PostBodyColors {
  accent: string;
  muted: string;
}

export interface PostBodyProps {
  text: string;
  /** Names to highlight as @mentions (from `settings.mentions[].name`). */
  mentionNames?: readonly string[];
  colors: PostBodyColors;
}

const BODY_STYLE: CSSProperties = {
  fontSize: 14,
  lineHeight: 1.43,
};

function linkStyle(color: string): CSSProperties {
  return { color, textDecoration: 'none', fontWeight: 500 };
}

/** Split text into plain runs and highlighted entity nodes. */
function linkify(
  text: string,
  colors: PostBodyColors,
  mentionNames: readonly string[],
): ReactNode[] {
  return tokenizeCaption('linkedin', text, { mentionNames }).map((token, key) =>
    renderToken(token, key, colors.accent),
  );
}

function renderToken({ kind, value }: CaptionToken, key: number, accent: string): ReactNode {
  if (kind === 'link') {
    return (
      <a key={key} href={value} style={linkStyle(accent)} target="_blank" rel="noreferrer">
        {value}
      </a>
    );
  }
  if (kind === 'hashtag') {
    // Preview-only hashtag: no real destination, so prevent the host SPA from
    // navigating / scrolling to top on click.
    return (
      <a key={key} href="#" style={linkStyle(accent)} onClick={(e) => e.preventDefault()}>
        {value}
      </a>
    );
  }
  if (kind === 'mention') {
    return (
      <span key={key} style={linkStyle(accent)}>
        {value}
      </span>
    );
  }
  return <Fragment key={key}>{value}</Fragment>;
}

export function PostBody({ text, mentionNames = [], colors }: PostBodyProps) {
  return (
    <ExpandableText
      text={text}
      render={(shown) => linkify(shown, colors, mentionNames)}
      lines={3}
      lessLabel="see less"
      toggleColor={colors.muted}
      style={BODY_STYLE}
    />
  );
}
