import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ArticleCard } from './ArticleCard';

describe('<ArticleCard>', () => {
  it('renders the title, description and domain', () => {
    render(
      <ArticleCard
        article={{
          source: 'https://www.acme.com/blog/launch',
          title: 'We launched the thing',
          description: 'A short subtext about the launch.',
        }}
      />,
    );
    expect(screen.getByText('We launched the thing')).toBeDefined();
    expect(screen.getByText('A short subtext about the launch.')).toBeDefined();
    expect(screen.getByText('acme.com')).toBeDefined();
  });

  it('renders a thumbnail image when provided', () => {
    const { container } = render(
      <ArticleCard
        article={{ source: 'https://acme.com', title: 'T' }}
        thumbnail={{ id: 'med_1', kind: 'image', state: 'ready', src: 'https://cdn/x.jpg' }}
      />,
    );
    expect(container.querySelector('img')).not.toBeNull();
  });

  it('prints the source as given when it is not a URL', () => {
    render(<ArticleCard article={{ source: 'not a url', title: 'T' }} />);
    expect(screen.getByText('not a url')).toBeDefined();
  });
});
