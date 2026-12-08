import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useWatch } from './hooks/use-watch';
import { ServicesProvider, useServices } from './services-context';
import { createTestServices } from './testing/services';

function ThemeProbe() {
  const services = useServices();
  const settings = useWatch(services.watchSettings);
  return (
    <>
      <p>{settings.status === 'ready' ? settings.value.theme : settings.status}</p>
      <button type="button" onClick={() => void services.updateSettings({ theme: 'light' })}>
        light
      </button>
    </>
  );
}

describe('ServicesProvider', () => {
  it('gives components the use cases and their changes', async () => {
    render(
      <ServicesProvider services={createTestServices()}>
        <ThemeProbe />
      </ServicesProvider>,
    );
    expect(await screen.findByText('system')).toBeInTheDocument();

    act(() => {
      screen.getByRole('button', { name: 'light' }).click();
    });

    expect(await screen.findByText('light')).toBeInTheDocument();
  });

  it('fails clearly when the provider is missing', () => {
    expect(() => render(<ThemeProbe />)).toThrow('useServices must be used inside');
  });
});
