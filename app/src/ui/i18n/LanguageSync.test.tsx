import { render, screen } from '@testing-library/react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Observer } from '../../application/ports/observer';
import { DEFAULT_SETTINGS_VALUES, type SettingsValues } from '../../domain/settings';
import { ServicesProvider, type AppServices } from '../services-context';
import { createTestServices } from '../testing/services';
import { createI18n } from './i18n';
import { LanguageSync } from './LanguageSync';

function servicesEmitting(emit: (observer: Observer<SettingsValues>) => void): AppServices {
  return {
    ...createTestServices(),
    watchSettings: (observer) => {
      queueMicrotask(() => {
        emit(observer);
      });
      return () => undefined;
    },
    updateSettings: () => Promise.resolve(DEFAULT_SETTINGS_VALUES),
  };
}

function Heading() {
  const { t } = useTranslation();
  return <h1>{t('settings.heading')}</h1>;
}

function renderSync(services: AppServices, preferredLanguages: readonly string[]) {
  return render(
    <ServicesProvider services={services}>
      <I18nextProvider i18n={createI18n('en')}>
        <LanguageSync preferredLanguages={preferredLanguages}>
          <Heading />
        </LanguageSync>
      </I18nextProvider>
    </ServicesProvider>,
  );
}

describe('LanguageSync', () => {
  beforeEach(() => {
    document.documentElement.lang = '';
    document.title = '';
  });

  it('renders nothing until the settings are loaded', () => {
    renderSync(
      servicesEmitting(() => undefined),
      ['en'],
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('follows the browser language for the system setting', async () => {
    renderSync(
      servicesEmitting((observer) => {
        observer.next(DEFAULT_SETTINGS_VALUES);
      }),
      ['de-AT', 'en'],
    );

    expect(await screen.findByRole('heading', { name: 'Einstellungen' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('de');
  });

  it('sets the document title in the active language', async () => {
    renderSync(
      servicesEmitting((observer) => {
        observer.next({ uiLanguage: 'en', theme: 'system' });
      }),
      ['de'],
    );

    await screen.findByRole('heading', { name: 'Settings' });
    expect(document.title).toBe('Personal Language Trainer');
    expect(document.documentElement.lang).toBe('en');
  });

  it('still renders the app when the settings cannot be read', async () => {
    renderSync(
      servicesEmitting((observer) => {
        observer.error(new Error('storage unavailable'));
      }),
      ['de'],
    );

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });
});
