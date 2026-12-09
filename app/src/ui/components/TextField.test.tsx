import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TextField } from './TextField';

describe('TextField', () => {
  it('is named by its label and reachable with Tab', async () => {
    const user = userEvent.setup();
    render(<TextField label="Meaning" />);

    await user.tab();
    await user.keyboard('water');

    const field = screen.getByRole('textbox', { name: 'Meaning' });
    expect(field).toHaveFocus();
    expect(field).toHaveValue('water');
    expect(field).not.toHaveAttribute('aria-describedby');
    expect(field).not.toBeInvalid();
  });

  it('describes the field with its hint', () => {
    render(<TextField label="Meaning" hint="In your own words" />);

    expect(screen.getByRole('textbox', { name: 'Meaning' })).toHaveAccessibleDescription(
      'In your own words',
    );
  });

  it('marks the field invalid and announces the error with the hint', () => {
    render(<TextField label="Meaning" hint="In your own words" error="Please enter a meaning." />);

    const field = screen.getByRole('textbox', { name: 'Meaning' });
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('In your own words Please enter a meaning.');
  });
});
