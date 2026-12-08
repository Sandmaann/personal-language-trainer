import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createFixedClock } from '../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../adapters/in-memory/settings-repository';
import { updateSettings } from '../application/settings/update-settings';
import { watchSettings } from '../application/settings/watch-settings';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../domain/record';
import { useWatch } from './hooks/use-watch';
import { ServicesProvider, useServices, type AppServices } from './services-context';

function createServices(): AppServices {
  const dependencies = {
    settingsRepository: createInMemorySettingsRepository(),
    clock: createFixedClock(),
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
  };
  return {
    watchSettings: (observer) => watchSettings(dependencies, observer),
    updateSettings: (input) => updateSettings(dependencies, input),
  };
}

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
      <ServicesProvider services={createServices()}>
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
