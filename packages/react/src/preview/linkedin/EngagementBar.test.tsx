import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EngagementBar } from './EngagementBar';

describe('<EngagementBar>', () => {
  it('labels the four actions in words', () => {
    render(<EngagementBar />);
    const actions = screen.getByRole('group', { name: 'Post actions' });
    expect(actions.textContent).toBe('LikeCommentRepostSend');
  });

  it('stacks each icon over a 12px label in a narrow card, as LinkedIn’s app does', () => {
    const { container } = render(<EngagementBar />);
    const actions = screen.getByRole('group', { name: 'Post actions' });
    const css = container.querySelector('style')?.textContent ?? '';

    expect(actions.style.containerType).toBe('inline-size');
    expect(css).toMatch(
      /@container \(max-width: 400px\) \{\s*\[data-pr-li-action\] \{[^}]*flex-direction: column;[^}]*font-size: 12px;/,
    );
  });
});
