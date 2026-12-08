import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDatabase } from './adapters/dexie/database';
import { createDexieSettingsRepository } from './adapters/dexie/settings-repository';
import { createSystemClock } from './adapters/system/clock';
import { createCryptoIdGenerator } from './adapters/system/id-generator';
import { createServiceWorkerUpdates } from './adapters/pwa/service-worker-updates';
import { registerSW } from 'virtual:pwa-register';
import type { SettingsDependencies } from './application/settings/dependencies';
import { updateSettings } from './application/settings/update-settings';
import { watchSettings } from './application/settings/watch-settings';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './domain/record';
import { resolveUiLanguage } from './domain/ui-language';
import { I18nextProvider } from 'react-i18next';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { z } from 'zod';
import { createI18n } from './ui/i18n/i18n';
import { LanguageSync } from './ui/i18n/LanguageSync';
import { routes } from './ui/routes';
import { ServicesProvider, type AppServices } from './ui/services-context';
import { ThemeSync } from './ui/theme/ThemeSync';
import './ui/styles/tokens.css';
import './ui/styles/fonts.css';
import './ui/styles/global.css';

// The Content Security Policy forbids eval; without this, zod probes `new Function` and the
// browser reports a policy violation even though zod falls back on its own.
z.config({ jitless: true });

// Composition root: the only place that knows the concrete adapters.
const db = new AppDatabase();
const settingsDependencies: SettingsDependencies = {
  settingsRepository: createDexieSettingsRepository(db),
  clock: createSystemClock(),
  idGenerator: createCryptoIdGenerator(),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
};
const appUpdates = createServiceWorkerUpdates(registerSW);
const services: AppServices = {
  watchSettings: (observer) => watchSettings(settingsDependencies, observer),
  updateSettings: (input) => updateSettings(settingsDependencies, input),
  watchAppUpdate: (observer) => appUpdates.watch(observer),
  applyAppUpdate: () => appUpdates.apply(),
};

// Start in the browser language; LanguageSync switches once the saved setting is loaded.
const i18n = createI18n(resolveUiLanguage('system', navigator.languages));
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root is missing in index.html');
}

createRoot(container).render(
  <StrictMode>
    <ServicesProvider services={services}>
      <ThemeSync />
      <I18nextProvider i18n={i18n}>
        <LanguageSync>
          <RouterProvider router={router} />
        </LanguageSync>
      </I18nextProvider>
    </ServicesProvider>
  </StrictMode>,
);
