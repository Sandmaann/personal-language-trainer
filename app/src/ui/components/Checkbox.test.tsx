import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './Checkbox';

function Example() {
  const [checked, setChecked] = useState(false);
  return <Checkbox label="Preselect" checked={checked} onChange={setChecked} hint="A hint" />;
}

describe('Checkbox', () => {
  it('toggles by clicking the label', async () => {
    const user = userEvent.setup();
    render(<Example />);

    await user.click(screen.getByText('Preselect'));

    expect(screen.getByRole('checkbox', { name: 'Preselect' })).toBeChecked();
  });

  it('toggles with Space', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.tab();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'Preselect' })).toBeChecked();
  });

  it('describes the checkbox with its hint', () => {
    render(<Example />);
    expect(screen.getByRole('checkbox', { name: 'Preselect' })).toHaveAccessibleDescription(
      'A hint',
    );
  });

  it('is disabled while the value is loading', () => {
    const onChange = vi.fn();
    render(<Checkbox label="Preselect" checked={undefined} onChange={onChange} />);
    expect(screen.getByRole('checkbox', { name: 'Preselect' })).toBeDisabled();
  });

  it('marks the label with its language', () => {
    render(<Checkbox label="名詞" checked={false} onChange={() => undefined} lang="ja" />);
    expect(screen.getByText('名詞')).toHaveAttribute('lang', 'ja');
  });

  it('can be disabled while a change is saved', () => {
    render(<Checkbox label="Preselect" checked onChange={() => undefined} disabled />);
    expect(screen.getByRole('checkbox', { name: 'Preselect' })).toBeDisabled();
  });
});
