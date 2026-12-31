'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export interface ExpandableTextProps {
  text: string;
  /** Turns the visible slice of `text` into markup (links, hashtags). It must
   * render exactly the slice's characters: the fit is measured on its output. */
  render?: (shown: string) => ReactNode;
  /** How many lines the folded text takes. Defaults to 2. */
  lines?: number;
  /** Color of the "more"/"less" toggle. Defaults to inheriting the text color. */
  toggleColor?: string;
  /** Font weight of the toggle. Defaults to 600. */
  toggleWeight?: number;
  /** Defaults to "more". */
  moreLabel?: string;
  /** Defaults to "less". */
  lessLabel?: string;
  style?: CSSProperties;
}

/**
 * Folds a long text to `lines` lines, as the social apps do: it shows the whole
 * words that fit and ends the last of them with an inline "… more", which expands
 * to the full text with an inline "less". Text that fits has no toggle. It keeps
 * line breaks and takes its font and color from the element around it.
 *
 * When not even the first word fits, or there is no word (only emoji), it cuts
 * between characters instead and never splits an emoji. The toggle is one button
 * that keeps keyboard focus when it switches.
 */
export function ExpandableText({
  text,
  render = (shown) => shown,
  lines = 2,
  toggleColor,
  toggleWeight = TOGGLE_WEIGHT,
  moreLabel = 'more',
  lessLabel = 'less',
  style,
}: ExpandableTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLSpanElement>(null);
  const markup = useRef<{ text: string; copy: DocumentFragment } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [fold, setFold] = useState<{ text: string; end: number } | null>(null);

  // Until `text` is measured (SSR, first render, an edit) it renders in full under
  // a CSS clamp: the same lines the fold will take, so measuring shifts nothing.
  const foldEnd = fold?.text === text ? fold.end : undefined;
  const end = expanded ? text.length : (foldEnd ?? text.length);
  const hasToggle = foldEnd === undefined ? expanded : foldEnd < text.length;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !content.current) {
      return;
    }
    if (markup.current?.text !== text) {
      // A new text is always rendered in full first, so `content` holds all of it.
      markup.current = { text, copy: copyChildren(content.current) };
    }
    const { copy } = markup.current;
    const measure = () => {
      const next = findFold(text, fitsIn(el, copy, { length: text.length, lines, moreLabel, toggleWeight }));
      setFold((prev) => (prev?.text === text && prev.end === next ? prev : { text, end: next }));
    };
    measure();
    // Observing `el`, not the window, also re-measures when a late web font
    // changes its height.
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, lines, moreLabel, toggleWeight]);

  return (
    <div style={style}>
      <div ref={ref} style={!expanded && foldEnd === undefined ? clampStyle(lines) : TEXT}>
        <span ref={content}>{render(text.slice(0, end))}</span>
        {hasToggle ? (
          <>
            {expanded ? ' ' : ELLIPSIS}
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              style={{ ...toggleStyle, fontWeight: toggleWeight, color: toggleColor ?? 'inherit' }}
            >
              {expanded ? lessLabel : moreLabel}
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

// Created on first fold, not at import: the SDK ships as one bundle, so a
// module-level throw (a browser without `Intl.Segmenter`) would break every hook.
let words: Intl.Segmenter | undefined;
let characters: Intl.Segmenter | undefined;

/**
 * How many characters of `text` the fold shows: all of them when
 * `fits(text.length)`, else the longest prefix ending on a word that `fits`
 * (with "… more" after it). Ending on a word, never on a space or a ".", is what
 * keeps "order.… more" from happening. If no word end fits, it is the longest
 * prefix of whole characters (graphemes) that does, and at least one of them.
 */
export function findFold(text: string, fits: (end: number) => boolean): number {
  if (fits(text.length)) {
    return text.length;
  }
  words ??= new Intl.Segmenter(undefined, { granularity: 'word' });
  const wordEnd = lastFitting(
    endsBefore(
      text.length,
      Array.from(words.segment(text)).filter((segment) => segment.isWordLike),
    ),
    fits,
  );
  if (wordEnd !== undefined) {
    return wordEnd;
  }
  characters ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const ends = endsBefore(text.length, Array.from(characters.segment(text)));
  return lastFitting(ends, fits) ?? ends[0] ?? text.length;
}

function endsBefore(length: number, segments: readonly Intl.SegmentData[]): number[] {
  return segments
    .map((segment) => segment.index + segment.segment.length)
    .filter((end) => end < length);
}

/** The last of the ascending `ends` that `fits`, by binary search. */
function lastFitting(
  ends: readonly number[],
  fits: (end: number) => boolean,
): number | undefined {
  let best: number | undefined;
  let low = 0;
  let high = ends.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = ends[mid];
    if (candidate === undefined) {
      break;
    }
    if (fits(candidate)) {
      best = candidate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

/**
 * Lays a candidate out in a hidden probe at `el`'s width, inside `el` so it
 * inherits the font and wrapping, and checks it stays within `lines`. The probe
 * is gone before the predicate returns, so React never sees it.
 */
function fitsIn(
  el: HTMLElement,
  copy: DocumentFragment,
  {
    length,
    lines,
    moreLabel,
    toggleWeight,
  }: { length: number; lines: number; moreLabel: string; toggleWeight: number },
) {
  return (end: number) => {
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;visibility:hidden;width:${el.getBoundingClientRect().width}px`;
    el.append(probe);
    try {
      probe.replaceChildren('A');
      // Half a line of slack absorbs rounding without ever admitting another line.
      const maxHeight = (lines + 0.5) * probe.offsetHeight;
      probe.replaceChildren(
        ...(end < length
          ? [firstChars(copy, end), ELLIPSIS, moreReplica(moreLabel, toggleWeight)]
          : [copy.cloneNode(true)]),
      );
      return probe.offsetHeight <= maxHeight;
    } finally {
      probe.remove();
    }
  };
}

function copyChildren(el: HTMLElement): DocumentFragment {
  const copy = document.createDocumentFragment();
  copy.append(...Array.from(el.childNodes, (node) => node.cloneNode(true)));
  return copy;
}

/** A copy of `markup` cut to its first `count` characters, elements intact. */
function firstChars(markup: DocumentFragment, count: number): Node {
  const copy = markup.cloneNode(true);
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  let left = count;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue ?? '';
    node.nodeValue = value.slice(0, Math.max(left, 0));
    left -= value.length;
  }
  return copy;
}

/** Same width as the real "more" button: same text, same weight, inherited font. */
function moreReplica(label: string, weight: number): HTMLElement {
  const replica = document.createElement('span');
  replica.style.fontWeight = String(weight);
  replica.textContent = label;
  return replica;
}

const ELLIPSIS = '… ';
const TOGGLE_WEIGHT = 600;

const TEXT: CSSProperties = {
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
};

function clampStyle(lines: number): CSSProperties {
  return {
    ...TEXT,
    display: '-webkit-box',
    WebkitLineClamp: lines,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  };
}

const toggleStyle: CSSProperties = {
  padding: 0,
  border: 0,
  background: 'transparent',
  font: 'inherit',
  cursor: 'pointer',
};
