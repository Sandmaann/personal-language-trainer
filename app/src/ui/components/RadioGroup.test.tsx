import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { RadioGroup } from './RadioGroup';

const OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

type Theme = (typeof OPTIONS)[number]['value'];

function Example({ initial }: { initial: Theme | undefined }) {
  const [value, setValue] = useState(initial);
  return (
    <RadioGroup name="theme" legend="Theme" options={OPTIONS} value={value} onChange={setValue} />
  );
}

describe('RadioGroup', () => {
  it('groups the options under its legend', () => {
    render(<Example initial="light" />);

    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
  });

  it('checks nothing while the value is unknown', () => {
    render(<Example initial={undefined} />);

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
  });

  it('moves the choice with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<Example initial="system" />);

    await user.tab();
    expect(screen.getByRole('radio', { name: 'System' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
  });

  it('marks labels with their language', () => {
    render(
      <RadioGroup
        name="lang"
        legend="Language"
        options={[{ value: 'de', label: 'Deutsch', lang: 'de' }]}
        value="de"
        onChange={() => undefined}
      />,
    );

    expect(screen.getByText('Deutsch')).toHaveAttribute('lang', 'de');
  });
});
