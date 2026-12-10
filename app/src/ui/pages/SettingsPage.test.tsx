import { act, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { SettingsRepository } from '../../application/ports/settings-repository';
import { LanguageSync } from '../i18n/LanguageSync';
import { ThemeSync } from '../theme/ThemeSync';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

function renderSettings(settingsRepository: SettingsRepository) {
  return renderApp({
    path: '/settings',
    services: createTestServices({ settingsRepository }),
    wrap: (app: ReactNode) => (
      <>
        <ThemeSync />
        <LanguageSync preferredLanguages={['en-US']}>{app}</LanguageSync>
      </>
    ),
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
    // LanguageSync remounts the page on a language change; the setting subscribes again.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
    });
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
    // LanguageSync remounts the page on a language change; the setting subscribes again.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
    });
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

describe('SettingsPage theme switch', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('follows the system theme by default', async () => {
    renderSettings(createInMemorySettingsRepository());

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Same as system' })).toBeChecked();
    });
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('switches to the dark theme', async () => {
    renderSettings(createInMemorySettingsRepository());

    await choose('Dark');

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    });
    // ThemeSync and ThemeSetting have separate subscriptions.
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    });
  });

  it('keeps the chosen theme after a reload', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    const first = renderSettings(settingsRepository);
    await choose('Light');
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    });
    first.unmount();
    document.documentElement.removeAttribute('data-theme');

    renderSettings(settingsRepository);

    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    });
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('switches back to the system theme', async () => {
    renderSettings(createInMemorySettingsRepository());
    await choose('Dark');
    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    });

    await choose('Same as system');

    await waitFor(() => {
      expect(document.documentElement).not.toHaveAttribute('data-theme');
    });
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

  it('tells the user when the theme cannot be saved', async () => {
    document.documentElement.removeAttribute('data-theme');
    const services = createTestServices();
    renderApp({
      path: '/settings',
      services: {
        ...services,
        updateSettings: () => Promise.reject(new Error('quota exceeded')),
      },
      wrap: (app: ReactNode) => (
        <>
          <ThemeSync />
          <LanguageSync preferredLanguages={['en-US']}>{app}</LanguageSync>
        </>
      ),
    });

    await choose('Dark');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the setting. Please try again.',
    );
    expect(screen.getByRole('radio', { name: 'Same as system' })).toBeChecked();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });
});

describe('SettingsPage entries', () => {
  it('preselects recently used categories until switched off, and keeps the choice', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    renderSettings(settingsRepository);

    const checkbox = await screen.findByRole('checkbox', {
      name: 'Preselect recently used categories',
    });
    await waitFor(() => {
      expect(checkbox).toBeChecked();
    });

    act(() => {
      checkbox.click();
    });

    await waitFor(() => {
      expect(checkbox).not.toBeChecked();
    });
    expect((await settingsRepository.get('local'))?.preselectRecentCategories).toBe(false);
  });
});

describe('SettingsPage learning', () => {
  it('shows 10 new cards per day and saves a changed number', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    renderSettings(settingsRepository);
    const user = userEvent.setup();

    const field = await screen.findByRole('spinbutton', { name: 'New cards per day' });
    await waitFor(() => {
      expect(field).toHaveValue(10);
    });

    await user.clear(field);
    await user.type(field, '25');

    await waitFor(async () => {
      expect((await settingsRepository.get('local'))?.newCardsPerDay).toBe(25);
    });
  });

  it('keeps an out-of-range number unsaved and explains the range', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    renderSettings(settingsRepository);
    const user = userEvent.setup();
    const field = await screen.findByRole('spinbutton', { name: 'New cards per day' });
    await waitFor(() => {
      expect(field).toHaveValue(10);
    });

    await user.clear(field);
    await user.type(field, '101');

    expect(field).toBeInvalid();
    expect(screen.getByText('Please enter a whole number from 0 to 100.')).toBeInTheDocument();
    expect((await settingsRepository.get('local'))?.newCardsPerDay).toBe(10);
  });
});

describe('SettingsPage session summary', () => {
  it('counts Hard as known and shows every part until switched off', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    renderSettings(settingsRepository);

    const hard = await screen.findByRole('checkbox', { name: 'Hard counts as known' });
    const time = screen.getByRole('checkbox', { name: 'Show time' });
    const help = screen.getByRole('checkbox', { name: 'Show share with help' });
    await waitFor(() => {
      expect(hard).toBeChecked();
    });
    expect(time).toBeChecked();

    act(() => {
      hard.click();
    });
    await waitFor(() => {
      expect(hard).not.toBeChecked();
    });
    act(() => {
      time.click();
    });
    await waitFor(() => {
      expect(time).not.toBeChecked();
    });
    act(() => {
      help.click();
    });
    await waitFor(() => {
      expect(help).not.toBeChecked();
    });

    const saved = await settingsRepository.get('local');
    expect(saved?.hardCountsAsKnown).toBe(false);
    expect(saved?.hiddenSummaryParts).toEqual(['time', 'help']);

    act(() => {
      time.click();
    });
    await waitFor(async () => {
      expect((await settingsRepository.get('local'))?.hiddenSummaryParts).toEqual(['help']);
    });
  });
});
