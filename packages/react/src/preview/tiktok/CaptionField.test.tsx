import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TikTokCaptionField } from './CaptionField';

/** The editable caption (MUST #2): the server's counter, live edits. */
describe('<TikTokCaptionField>', () => {
  it('shows the counter validate reported', () => {
    render(
      <TikTokCaptionField
        value="hello"
        onChange={() => {}}
        usage={{ used: 5, max: 2200 }}
      />,
    );
    expect(screen.getByText('5 / 2,200')).toBeDefined();
    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe(
      'false',
    );
  });

  it('flags a caption over its cap', () => {
    render(
      <TikTokCaptionField
        value="…"
        onChange={() => {}}
        usage={{ used: 4001, max: 4000 }}
      />,
    );
    expect(screen.getByText('4,001 / 4,000')).toBeDefined();
    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('shows no count before the first verdict', () => {
    render(<TikTokCaptionField value="hello" onChange={() => {}} />);
    expect(screen.queryByText(/ \/ /)).toBeNull();
  });

  it('fires onChange with the edited text', () => {
    const onChange = vi.fn();
    render(<TikTokCaptionField value="" onChange={onChange} />);
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'new caption' },
    });
    expect(onChange).toHaveBeenCalledWith('new caption');
  });
});
