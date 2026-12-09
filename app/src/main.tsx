// Must stay the first import: it configures zod before any schema is created.
import './adapters/system/zod-config';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDatabase } from './adapters/dexie/database';
import { createDexieCategoryRepository } from './adapters/dexie/category-repository';
import { createDexieSettingsRepository } from './adapters/dexie/settings-repository';
import { createSystemClock } from './adapters/system/clock';
import { createCryptoIdGenerator } from './adapters/system/id-generator';
import { createServiceWorkerUpdates } from './adapters/pwa/service-worker-updates';
import { registerSW } from 'virtual:pwa-register';
import { syncSystemCategories } from './application/categories/sync-system-categories';
import type { SettingsDependencies } from './application/settings/dependencies';
import { updateSettings } from './application/settings/update-settings';
import { watchSettings } from './application/settings/watch-settings';
import { rubyTextParser, type LanguageExtensions } from './domain/language-extensions';
import { languageModuleSchema } from './domain/language-module';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './domain/record';
import { createScheduler } from './domain/scheduling';
import { previewNextDue } from './application/reviews/preview-next-due';
import { resolveUiLanguage } from './domain/ui-language';
import { I18nextProvider } from 'react-i18next';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createI18n } from './ui/i18n/i18n';
import { LanguageSync } from './ui/i18n/LanguageSync';
import { routes } from './ui/routes';
import { ServicesProvider, type AppServices } from './ui/services-context';
import { ThemeSync } from './ui/theme/ThemeSync';
import './ui/styles/tokens.css';
import './ui/styles/fonts.css';
import './ui/styles/global.css';
import { japaneseModule } from '../../modules/ja';

// Composition root: the only place that knows the concrete adapters.
const db = new AppDatabase();
const clock = createSystemClock();

// Language modules by target language (ADR 0007, 0008). An invalid module is a programming error.
const LANGUAGE_MODULES: Readonly<
  Record<string, { config: unknown; extensions: LanguageExtensions } | undefined>
> = { ja: japaneseModule };
const selectedModule = LANGUAGE_MODULES[DEFAULT_LANGUAGE_PAIR.target];
const languageModule = languageModuleSchema.parse(selectedModule?.config);
if (languageModule.language !== DEFAULT_LANGUAGE_PAIR.target) {
  throw new Error(
    `Language module for "${DEFAULT_LANGUAGE_PAIR.target}" is "${languageModule.language}"`,
  );
}

const settingsDependencies: SettingsDependencies = {
  settingsRepository: createDexieSettingsRepository(db),
  clock,
  idGenerator: createCryptoIdGenerator(),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
};
const appUpdates = createServiceWorkerUpdates(registerSW);

// Nothing renders categories yet, so the app starts without waiting for the sync.
syncSystemCategories({
  categoryRepository: createDexieCategoryRepository(db),
  clock,
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  languageModule,
}).catch((error: unknown) => {
  console.error('Syncing system categories failed', error);
});

// Loads in the background; only rating waits for it and reports a failure as an error value (ADR 0009).
const scheduler = createScheduler();
scheduler.catch((error: unknown) => {
  console.error('Loading the scheduler failed', error);
});

const services: AppServices = {
  watchSettings: (observer) => watchSettings(settingsDependencies, observer),
  updateSettings: (input) => updateSettings(settingsDependencies, input),
  watchAppUpdate: (observer) => appUpdates.watch(observer),
  applyAppUpdate: () => appUpdates.apply(),
  parseRubyText: rubyTextParser(selectedModule?.extensions ?? {}),
  languageModule,
  previewNextDue: (input) => previewNextDue({ clock, scheduler }, input),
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
