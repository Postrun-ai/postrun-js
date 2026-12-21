import type { PostPlatform } from '@postrun/js';
import twitterText, { type EntityWithIndices } from 'twitter-text';

/** The networks whose caption a Postrun card highlights, by SDK platform. */
export type CaptionNetwork = Extract<
  PostPlatform,
  'x' | 'linkedin' | 'instagram' | 'tiktok' | 'facebook_page' | 'youtube'
>;

/** A run of a caption: plain text, or a part the network highlights. X's
 * $cashtags count as hashtags (X draws them alike). */
export interface CaptionToken {
  kind: 'text' | 'hashtag' | 'mention' | 'link';
  value: string;
}

export interface TokenizeCaptionOptions {
  /** LinkedIn only: names to mark as mentions (`settings.mentions[].name`). */
  mentionNames?: readonly string[];
}

type Highlight = Exclude<CaptionToken['kind'], 'text'>;

interface Match {
  kind: Highlight;
  start: number;
  end: number;
}

/**
 * Splits a caption into the runs a network's card highlights, in order, so an
 * editor marks exactly what the card shows. Every card renders its caption from
 * this, and joining the values gives back the text.
 */
export function tokenizeCaption(
  network: CaptionNetwork,
  text: string,
  options: TokenizeCaptionOptions = {},
): CaptionToken[] {
  return splitAt(text, MATCHERS[network](text, options));
}

const MATCHERS: Record<
  CaptionNetwork,
  (text: string, options: TokenizeCaptionOptions) => Match[]
> = {
  x: xMatches,
  linkedin: linkedinMatches,
  instagram: tagMatches,
  tiktok: tagMatches,
  facebook_page: facebookMatches,
  youtube: youtubeMatches,
};

const WORD = String.raw`[\p{L}\p{M}\p{N}_]+`;
const HASHTAG = new RegExp(`#${WORD}`, 'gu');
/** A handle may hold dots, but never ends on one. */
const MENTION = new RegExp(String.raw`@${WORD}(?:\.${WORD})*`, 'gu');

/** Instagram and TikTok: #hashtags and @mentions; links stay plain text. */
function tagMatches(text: string): Match[] {
  return [...regexMatches(text, HASHTAG, 'hashtag'), ...regexMatches(text, MENTION, 'mention')];
}

/** X: twitter-text, the parser X itself uses. */
function xMatches(text: string): Match[] {
  return twitterText.extractEntitiesWithIndices(text).map((entity) => ({
    kind: xKind(entity),
    start: entity.indices[0],
    end: entity.indices[1],
  }));
}

function xKind(entity: EntityWithIndices): Highlight {
  if ('url' in entity) {
    return 'link';
  }
  return 'screenName' in entity ? 'mention' : 'hashtag';
}

/** LinkedIn: http(s) links, #hashtags, and the mention names the post carries. */
function linkedinMatches(text: string, { mentionNames = [] }: TokenizeCaptionOptions): Match[] {
  const names = mentionNames.filter((name) => name.trim().length > 0);
  const mentions = names.length
    ? regexMatches(text, new RegExp(names.map(escapeRegExp).join('|'), 'gu'), 'mention')
    : [];
  return [
    ...linkMatches(text, { bareDomains: false }),
    ...regexMatches(text, HASHTAG, 'hashtag'),
    ...mentions,
  ];
}

/** Facebook: links, bare domains included, and #hashtags. */
function facebookMatches(text: string): Match[] {
  return [...linkMatches(text, { bareDomains: true }), ...regexMatches(text, HASHTAG, 'hashtag')];
}

const TIMESTAMP = /(?<![\p{L}\p{N}_:])(?:\d{1,2}:)?\d{1,2}:[0-5]\d(?![\p{L}\p{N}_:])/gu;

function youtubeMatches(text: string): Match[] {
  return [
    ...linkMatches(text, { bareDomains: false }),
    ...regexMatches(text, TIMESTAMP, 'link'),
    ...tagMatches(text),
  ];
}

/** Links found by twitter-text, so closing punctuation stays out of them. */
function linkMatches(text: string, { bareDomains }: { bareDomains: boolean }): Match[] {
  return twitterText
    .extractUrlsWithIndices(text, { extractUrlsWithoutProtocol: bareDomains })
    .map(({ indices: [start, end] }) => ({ kind: 'link', start, end }));
}

function regexMatches(text: string, pattern: RegExp, kind: Highlight): Match[] {
  return Array.from(text.matchAll(pattern), (match) => ({
    kind,
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The text between and around the matches; a match that overlaps an earlier
 * one is dropped. */
function splitAt(text: string, matches: readonly Match[]): CaptionToken[] {
  const tokens: CaptionToken[] = [];
  let cursor = 0;
  for (const match of [...matches].sort((a, b) => a.start - b.start)) {
    if (match.start < cursor) {
      continue;
    }
    if (match.start > cursor) {
      tokens.push({ kind: 'text', value: text.slice(cursor, match.start) });
    }
    tokens.push({ kind: match.kind, value: text.slice(match.start, match.end) });
    cursor = match.end;
  }
  if (cursor < text.length) {
    tokens.push({ kind: 'text', value: text.slice(cursor) });
  }
  return tokens;
}
