import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExpandableText } from '../index';
import { findFold } from './ExpandableText';
import { fakeTextLayout } from './test-helpers';

describe('findFold', () => {
  it('shows the whole text when it fits', () => {
    expect(findFold('short caption', () => true)).toBe('short caption'.length);
  });

  it('ends the fold on a whole word', () => {
    const text = 'hello world again';
    expect(text.slice(0, findFold(text, (end) => end <= 8))).toBe('hello');
  });

  it.each(['order.', 'order,', 'order!', 'order…', 'order —', 'order!!! 🎉', '“order.”'])(
    'leaves no punctuation before the ellipsis (%s)',
    (cut) => {
      const text = `Place the ${cut} Then wait for the box`;
      const shown = text.slice(0, findFold(text, (end) => end <= `Place the ${cut}`.length));
      expect(shown).toMatch(/order$/);
    },
  );

  it('folds scripts written without spaces at a word, not at the end', () => {
    const text = '今日はとても良い天気ですね。明日も晴れるといいですね。';
    const end = findFold(text, (n) => n <= 10);
    expect(end).toBeGreaterThan(0);
    expect(end).toBeLessThanOrEqual(10);
  });

  const FAMILY = '👨‍👩‍👧';

  it.each([
    ['one unbroken word', 'a'.repeat(10_000), 'a'.repeat(100)],
    ['a long word, then more text', `${'a'.repeat(10_000)} the end`, 'a'.repeat(100)],
    ['only line breaks', '\n'.repeat(10_000), '\n'.repeat(100)],
    ['only emoji, each kept whole', FAMILY.repeat(1000), FAMILY.repeat(Math.floor(100 / FAMILY.length))],
  ])('cuts between characters when no word end fits: %s', (_, text, shown) => {
    expect(text.slice(0, findFold(text, (end) => end <= 100))).toBe(shown);
  });

  it('shows one whole character when not even that fits', () => {
    expect(findFold(FAMILY.repeat(3), () => false)).toBe(FAMILY.length);
    expect(findFold(FAMILY, () => false)).toBe(FAMILY.length);
  });

  it('binary-searches, so a long caption costs a few measurements', () => {
    const fits = vi.fn((end: number) => end <= 2500);
    findFold('word '.repeat(1000), fits);
    expect(fits.mock.calls.length).toBeLessThanOrEqual(12);
  });
});

/** 2 lines of 40 chars fit 80 chars, and the fold's "… more" takes 6 of them. */
const LEAD = `${'word '.repeat(13)}the order`;
const LONG = `${LEAD}. Then the parcel ships tomorrow morning with tracking.`;

describe('<ExpandableText>', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the whole text and no toggle when it fits', () => {
    fakeTextLayout(40);
    render(<ExpandableText text="short caption" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('short caption')).toBeDefined();
  });

  it('cuts at a word with "… more" inline after it, never "order.…"', () => {
    fakeTextLayout(40);
    const { container } = render(<ExpandableText text={LONG} lines={2} />);

    expect(container.textContent).toBe(`${LEAD}… more`);
    const line = screen.getByRole('button', { name: 'more' }).parentElement;
    expect(line?.textContent).toBe(`${LEAD}… more`);
  });

  it('expands to the full text with "less" inline, and folds again', () => {
    fakeTextLayout(40);
    const { container } = render(<ExpandableText text={LONG} lessLabel="see less" />);

    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    expect(container.textContent).toBe(`${LONG} see less`);
    expect(screen.getByRole('button', { name: 'see less' }).getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'see less' }));
    expect(container.textContent).toBe(`${LEAD}… more`);
  });

  it('folds with a custom "more" label and leaves room for its width', () => {
    fakeTextLayout(40);
    const { container } = render(<ExpandableText text={LONG} moreLabel="See more" />);

    expect(screen.getByRole('button', { name: 'See more' })).toBeDefined();
    expect(container.textContent).toBe(`${'word '.repeat(13)}the… See more`);
  });

  it('folds, expands and folds again with custom labels and lines', () => {
    fakeTextLayout(40);
    const comment = 'word '.repeat(100).trim();
    // 6 lines of 40 chars fit 240, and "… Read more" takes 11 of them.
    const folded = `${'word '.repeat(45)}word… Read more`;
    const { container } = render(
      <ExpandableText text={comment} lines={6} moreLabel="Read more" lessLabel="Show less" />,
    );
    expect(container.textContent).toBe(folded);
    expect(
      screen.getByRole('button', { name: 'Read more' }).getAttribute('aria-expanded'),
    ).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Read more' }));
    expect(container.textContent).toBe(`${comment} Show less`);
    expect(
      screen.getByRole('button', { name: 'Show less' }).getAttribute('aria-expanded'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(container.textContent).toBe(folded);
  });

  it('renders the visible slice through `render`, keeping its markup', () => {
    fakeTextLayout(40);
    render(
      <ExpandableText
        text={`#launch ${LONG}`}
        render={(shown) => (
          <>
            <a href="#">{shown.slice(0, 7)}</a>
            {shown.slice(7)}
          </>
        )}
      />,
    );
    expect(screen.getByText('#launch').tagName).toBe('A');
    expect(screen.getByRole('button', { name: 'more' })).toBeDefined();
  });

  it('folds when the text grows past the fold (live composer edits)', () => {
    fakeTextLayout(40);
    const { rerender } = render(<ExpandableText text="short caption" />);
    expect(screen.queryByRole('button')).toBeNull();

    rerender(<ExpandableText text={LONG} />);
    expect(screen.getByRole('button', { name: 'more' })).toBeDefined();
  });

  it('shows the new text, unfolded, when a folded text shrinks to fit', () => {
    fakeTextLayout(40);
    const { container, rerender } = render(<ExpandableText text={LONG} />);
    expect(container.textContent).toBe(`${LEAD}… more`);

    rerender(<ExpandableText text="short caption" />);
    expect(container.textContent).toBe('short caption');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('folds an unbroken 10,000-character word within its lines', () => {
    fakeTextLayout(40);
    const { container } = render(
      <ExpandableText text={'a'.repeat(10_000)} lines={6} moreLabel="Read more" />,
    );
    expect(container.textContent).toBe(`${'a'.repeat(229)}… Read more`);
  });

  it('keeps focus on the toggle when it expands and folds', () => {
    fakeTextLayout(40);
    render(<ExpandableText text={LONG} />);

    screen.getByRole('button', { name: 'more' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'less' }));

    fireEvent.click(screen.getByRole('button', { name: 'less' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'more' }));
  });

  it('keeps focus when it folds a text that changed while expanded', () => {
    fakeTextLayout(40);
    const { container, rerender } = render(<ExpandableText text={LONG} />);
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    screen.getByRole('button', { name: 'less' }).focus();

    rerender(<ExpandableText text={`New ${LONG}`} />);
    fireEvent.click(screen.getByRole('button', { name: 'less' }));

    expect(container.textContent).toBe(`New ${'word '.repeat(13)}the… more`);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'more' }));
  });

  it('drops the toggle when an expanded text shrinks to fit', () => {
    fakeTextLayout(40);
    const { container, rerender } = render(<ExpandableText text={LONG} />);
    fireEvent.click(screen.getByRole('button', { name: 'more' }));

    rerender(<ExpandableText text="short caption" />);
    expect(container.textContent).toBe('short caption');
  });

  it('re-measures when the card is resized', () => {
    const resized: Array<() => void> = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    const layout = fakeTextLayout(40);
    const { container } = render(<ExpandableText text={LONG} />);
    expect(container.textContent).toBe(`${LEAD}… more`);

    layout.resize(200);
    act(() => resized.forEach((callback) => callback()));

    expect(container.textContent).toBe(LONG);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
