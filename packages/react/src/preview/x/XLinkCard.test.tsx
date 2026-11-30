import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ResolvedMedia } from '../types';
import { XLinkCard } from './XLinkCard';

const image: ResolvedMedia = {
  id: 'og_1',
  kind: 'image',
  state: 'ready',
  src: 'https://cdn.test/og.jpg',
};

describe('<XLinkCard>', () => {
  it('shows the image at 1.91:1 named by the title, with the domain on it and under it', () => {
    render(
      <XLinkCard
        url="https://www.embercoffee.com/menu"
        title="Winter menu: oat lattes and pour-over"
        image={image}
      />,
    );

    const img = screen.getByRole('img', { name: 'Winter menu: oat lattes and pour-over' });
    expect(img.getAttribute('src')).toBe('https://cdn.test/og.jpg');
    expect(img.parentElement?.style.aspectRatio).toBe('1.91');
    expect(screen.getByText('embercoffee.com')).toBeDefined();
    expect(screen.getByText('From embercoffee.com')).toBeDefined();
  });

  it('holds the image slot while the image is processing', () => {
    render(
      <XLinkCard
        url="https://embercoffee.com"
        title="Ember Coffee"
        image={{ id: 'og_1', kind: 'image', state: 'processing' }}
      />,
    );
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('From embercoffee.com')).toBeDefined();
  });

  it('renders nothing for a url that is not a link', () => {
    const { container } = render(<XLinkCard url="not a url" title="Ember" image={image} />);
    expect(container.innerHTML).toBe('');
  });
});
