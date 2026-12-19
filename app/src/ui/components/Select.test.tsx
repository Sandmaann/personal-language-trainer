import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Select } from './Select';

function Fruit() {
  const [value, setValue] = useState('');
  return (
    <Select
      label="Fruit"
      placeholder="Choose a fruit"
      options={[
        { value: 'apple', label: 'Apple' },
        { value: 'peach', label: '桃', lang: 'ja' },
      ]}
      value={value}
      onChange={setValue}
    />
  );
}

describe('Select', () => {
  it('is named by its label and starts with the placeholder', () => {
    render(<Fruit />);
    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Choose a fruit' })).toBeInTheDocument();
  });

  it('emits the chosen value and marks labels with their language', async () => {
    const user = userEvent.setup();
    render(<Fruit />);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Fruit' }), 'peach');

    expect(screen.getByRole('combobox', { name: 'Fruit' })).toHaveValue('peach');
    expect(screen.getByRole('option', { name: '桃' })).toHaveAttribute('lang', 'ja');
  });
});
