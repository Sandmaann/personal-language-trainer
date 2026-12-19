// Must stay the first import: it configures zod before any schema is created.
import './adapters/system/zod-config';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDatabase } from './adapters/dexie/database';
import { createDexieCardRepository } from './adapters/dexie/card-repository';
import { createDexieCategoryRepository } from './adapters/dexie/category-repository';
import { createDexieCardStateRepository } from './adapters/dexie/card-state-repository';
import { createDexieEntryRepository } from './adapters/dexie/entry-repository';
import { createDexieReviewLog } from './adapters/dexie/review-log';
import { createDexieSettingsRepository } from './adapters/dexie/settings-repository';
import { createSystemClock } from './adapters/system/clock';
import { createCryptoIdGenerator } from './adapters/system/id-generator';
import { createServiceWorkerUpdates } from './adapters/pwa/service-worker-updates';
import { registerSW } from 'virtual:pwa-register';
import { createCategory } from './application/categories/create-category';
import type { CategoryDependencies } from './application/categories/dependencies';
import { listCategories } from './application/categories/list-categories';
import { renameCategory } from './application/categories/rename-category';
import { mergeCategories } from './application/categories/merge-categories';
import { deleteCategory } from './application/categories/delete-category';
import { setCategoryHidden } from './application/categories/set-category-hidden';
import { setCategoryCardTypes } from './application/categories/set-category-card-types';
import { syncSystemCategories } from './application/categories/sync-system-categories';
import { createEntry } from './application/entries/create-entry';
import type { EntryDependencies } from './application/entries/dependencies';
import { findDuplicates } from './application/entries/find-duplicates';
import { deleteEntry } from './application/entries/delete-entry';
import { getEntry } from './application/entries/get-entry';
import { getEntryProgress } from './application/entries/get-entry-progress';
import { setEntrySuspended } from './application/entries/set-entry-suspended';
import { updateEntry } from './application/entries/update-entry';
import { getRecentCategoryIds } from './application/entries/get-recent-category-ids';
import { getCardTypeDefaults } from './application/entries/card-type-defaults';
import type { ReviewDependencies } from './application/reviews/dependencies';
import { rateCard } from './application/reviews/rate-card';
import { undoLastRating } from './application/reviews/undo-last-rating';
import type { SessionDependencies } from './application/session/dependencies';
import { getSessionQueue } from './application/session/get-session-queue';
import { getTodayOverview } from './application/session/get-today-overview';
import { getSessionSummary } from './application/session/get-session-summary';
import { getStudyCard } from './application/session/get-study-card';
import type { SettingsDependencies } from './application/settings/dependencies';
import { updateSettings } from './application/settings/update-settings';
import { setCardTypeDefault } from './application/settings/set-card-type-default';
import { watchSettings } from './application/settings/watch-settings';
import {
  rubyTextParser,
  targetScriptDetector,
  type LanguageExtensions,
} from './domain/language-extensions';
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
const categoryRepository = createDexieCategoryRepository(db);
const parseRubyText = rubyTextParser(selectedModule?.extensions ?? {});
const isTargetScript = targetScriptDetector(selectedModule?.extensions ?? {});
const entryDependencies: EntryDependencies = {
  entryRepository: createDexieEntryRepository(db),
  cardRepository: createDexieCardRepository(db),
  categoryRepository,
  settingsRepository: settingsDependencies.settingsRepository,
  clock,
  idGenerator: createCryptoIdGenerator(),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  languageModule,
  parseRubyText,
};
const categoryDependencies: CategoryDependencies = {
  categoryRepository,
  entryRepository: entryDependencies.entryRepository,
  clock,
  idGenerator: entryDependencies.idGenerator,
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  languageModule,
};

// Nothing renders categories yet, so the app starts without waiting for the sync.
syncSystemCategories({
  categoryRepository,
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

const reviewDependencies: ReviewDependencies = {
  cardRepository: entryDependencies.cardRepository,
  cardStateRepository: createDexieCardStateRepository(db),
  reviewLog: createDexieReviewLog(db),
  clock,
  idGenerator: createCryptoIdGenerator(),
  scheduler,
};
const sessionDependencies: SessionDependencies = {
  cardRepository: reviewDependencies.cardRepository,
  cardStateRepository: reviewDependencies.cardStateRepository,
  entryRepository: entryDependencies.entryRepository,
  reviewLog: reviewDependencies.reviewLog,
  settingsRepository: settingsDependencies.settingsRepository,
  clock,
  userId: LOCAL_USER_ID,
};

const services: AppServices = {
  watchSettings: (observer) => watchSettings(settingsDependencies, observer),
  updateSettings: (input) => updateSettings(settingsDependencies, input),
  setCardTypeDefault: (input) =>
    setCardTypeDefault({ ...settingsDependencies, languageModule }, input),
  watchAppUpdate: (observer) => appUpdates.watch(observer),
  applyAppUpdate: () => appUpdates.apply(),
  parseRubyText,
  isTargetScript,
  languageModule,
  previewNextDue: (input) => previewNextDue({ clock, scheduler }, input),
  createEntry: (input) => createEntry(entryDependencies, input),
  findDuplicates: (input) => findDuplicates(entryDependencies, input),
  getRecentCategoryIds: () => getRecentCategoryIds(entryDependencies),
  getCardTypeDefaults: (input) => getCardTypeDefaults(entryDependencies, input),
  getEntry: (input) => getEntry(entryDependencies, input),
  getEntryProgress: (input) =>
    getEntryProgress({ ...sessionDependencies, scheduler, languageModule }, input),
  listCategories: () => listCategories(categoryDependencies),
  createCategory: (input) => createCategory(categoryDependencies, input),
  renameCategory: (input) => renameCategory(categoryDependencies, input),
  mergeCategories: (input) => mergeCategories(categoryDependencies, input),
  deleteCategory: (input) => deleteCategory(categoryDependencies, input),
  setCategoryHidden: (input) => setCategoryHidden(categoryDependencies, input),
  setCategoryCardTypes: (input) => setCategoryCardTypes(categoryDependencies, input),
  updateEntry: (input) => updateEntry(entryDependencies, input),
  deleteEntry: (input) => deleteEntry(entryDependencies, input),
  setEntrySuspended: (input) => setEntrySuspended(entryDependencies, input),
  getSessionQueue: (input) => getSessionQueue(sessionDependencies, input),
  getStudyCard: (input) => getStudyCard(sessionDependencies, input),
  getTodayOverview: () => getTodayOverview(sessionDependencies),
  getSessionSummary: (input) => getSessionSummary(sessionDependencies, input),
  rateCard: (input) => rateCard(reviewDependencies, input),
  undoLastRating: (input) => undoLastRating(reviewDependencies, input),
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
