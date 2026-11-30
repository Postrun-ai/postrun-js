import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CaptionTokens } from './CaptionTokens';

describe('<CaptionTokens>', () => {
  it('draws the network’s highlights in the given color, the rest as plain text', () => {
    const { container } = render(
      <p>
        <CaptionTokens network="instagram" text="Fresh #oatlatte. <b>hi</b>" color="red" />
      </p>,
    );
    const highlights = Array.from(container.querySelectorAll('span'), (span) => [
      span.textContent,
      span.style.color,
    ]);
    expect(highlights).toEqual([['#oatlatte', 'red']]);
    expect(container.textContent).toBe('Fresh #oatlatte. <b>hi</b>');
    expect(container.querySelector('b, a')).toBeNull();
  });
});
