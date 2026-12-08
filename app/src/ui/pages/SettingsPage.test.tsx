import { act, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { SettingsRepository } from '../../application/ports/settings-repository';
import { LanguageSync } from '../i18n/LanguageSync';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

function renderSettings(settingsRepository: SettingsRepository) {
  return renderApp({
    path: '/settings',
    services: createTestServices(settingsRepository),
    wrap: (app: ReactNode) => <LanguageSync preferredLanguages={['en-US']}>{app}</LanguageSync>,
  });
}

/** Waits until the app has rendered (after LanguageSync), then picks a language. */
async function choose(name: string) {
  const option = await screen.findByRole('radio', { name });
  act(() => {
    option.click();
  });
}

describe('SettingsPage language switch', () => {
  beforeEach(() => {
    document.documentElement.lang = 'en';
  });

  it('starts with the system language selected', async () => {
    renderSettings(createInMemorySettingsRepository());

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'System language' })).toBeChecked();
    });
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
  });

  it('switches the whole UI to German', async () => {
    renderSettings(createInMemorySettingsRepository());

    await choose('Deutsch');

    expect(await screen.findByRole('heading', { name: 'Einstellungen' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
  });

  it('keeps the chosen language after a reload', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    const first = renderSettings(settingsRepository);
    await choose('Deutsch');
    await screen.findByRole('heading', { name: 'Einstellungen' });
    first.unmount();

    renderSettings(settingsRepository);

    expect(await screen.findByRole('heading', { name: 'Einstellungen' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
  });

  it('switches back to English', async () => {
    renderSettings(createInMemorySettingsRepository());
    await choose('Deutsch');
    await screen.findByRole('heading', { name: 'Einstellungen' });

    await choose('English');

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });

  it('marks the language names with their own language', async () => {
    renderSettings(createInMemorySettingsRepository());

    expect(await screen.findByText('Deutsch')).toHaveAttribute('lang', 'de');
    expect(screen.getByText('English')).toHaveAttribute('lang', 'en');
  });
});

describe('SettingsPage when saving fails', () => {
  it('tells the user and keeps the current choice', async () => {
    const services = createTestServices();
    renderApp({
      path: '/settings',
      services: {
        ...services,
        updateSettings: () => Promise.reject(new Error('quota exceeded')),
      },
      wrap: (app: ReactNode) => <LanguageSync preferredLanguages={['en-US']}>{app}</LanguageSync>,
    });

    await choose('Deutsch');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the setting. Please try again.',
    );
    expect(screen.getByRole('radio', { name: 'System language' })).toBeChecked();
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });
});
