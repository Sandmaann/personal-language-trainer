import { createInMemoryAppUpdates } from '../../adapters/in-memory/app-updates';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { createCategory } from '../../application/categories/create-category';
import type { CategoryDependencies } from '../../application/categories/dependencies';
import { listCategories } from '../../application/categories/list-categories';
import { renameCategory } from '../../application/categories/rename-category';
import { mergeCategories } from '../../application/categories/merge-categories';
import { deleteCategory } from '../../application/categories/delete-category';
import { setCategoryHidden } from '../../application/categories/set-category-hidden';
import { setCategoryCardTypes } from '../../application/categories/set-category-card-types';
import { createEntry } from '../../application/entries/create-entry';
import type { EntryDependencies } from '../../application/entries/dependencies';
import { findDuplicates } from '../../application/entries/find-duplicates';
import { deleteEntry } from '../../application/entries/delete-entry';
import { getEntry } from '../../application/entries/get-entry';
import { getEntryProgress } from '../../application/entries/get-entry-progress';
import { setEntrySuspended } from '../../application/entries/set-entry-suspended';
import { updateEntry } from '../../application/entries/update-entry';
import { getRecentCategoryIds } from '../../application/entries/get-recent-category-ids';
import { getCardTypeDefaults } from '../../application/entries/card-type-defaults';
import type { AppUpdates } from '../../application/ports/app-updates';
import type { CardRepository } from '../../application/ports/card-repository';
import type { CategoryRepository } from '../../application/ports/category-repository';
import type { EntryRepository } from '../../application/ports/entry-repository';
import type { CardStateRepository } from '../../application/ports/card-state-repository';
import type { Clock } from '../../application/ports/clock';
import type { ReviewLog } from '../../application/ports/review-log';
import type { SettingsRepository } from '../../application/ports/settings-repository';
import { previewNextDue } from '../../application/reviews/preview-next-due';
import { rateCard } from '../../application/reviews/rate-card';
import { undoLastRating } from '../../application/reviews/undo-last-rating';
import { getSessionQueue } from '../../application/session/get-session-queue';
import { getTodayOverview } from '../../application/session/get-today-overview';
import { getSessionSummary } from '../../application/session/get-session-summary';
import { getStudyCard } from '../../application/session/get-study-card';
import { updateSettings } from '../../application/settings/update-settings';
import { setCardTypeDefault } from '../../application/settings/set-card-type-default';
import { watchSettings } from '../../application/settings/watch-settings';
import { plainRubyText, type RubySegment } from '../../domain/language-extensions';
import type { LanguageModule } from '../../domain/language-module';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createScheduler, type Scheduler } from '../../domain/scheduling';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import type { AppServices } from '../services-context';

// One real scheduler for all component tests; creating it is pure and takes milliseconds.
const testScheduler = createScheduler();

export interface TestServicesOptions {
  settingsRepository?: SettingsRepository;
  appUpdates?: AppUpdates;
  scheduler?: Promise<Scheduler>;
  entryRepository?: EntryRepository;
  cardRepository?: CardRepository;
  categoryRepository?: CategoryRepository;
  cardStateRepository?: CardStateRepository;
  reviewLog?: ReviewLog;
  clock?: Clock;
  languageModule?: LanguageModule;
  /** The UI may not import modules; tests that need readings pass their own parser. */
  parseRubyText?: (text: string) => RubySegment[];
  isTargetScript?: (text: string) => boolean;
}

/** The app's use cases wired to in-memory adapters, like main.tsx does with Dexie. */
export function createTestServices({
  settingsRepository = createInMemorySettingsRepository(),
  appUpdates = createInMemoryAppUpdates(),
  scheduler = testScheduler,
  entryRepository = createInMemoryEntryRepository(),
  cardRepository = createInMemoryCardRepository(),
  categoryRepository = createInMemoryCategoryRepository(),
  cardStateRepository = createInMemoryCardStateRepository(),
  reviewLog = createInMemoryReviewLog(),
  clock = createFixedClock(),
  languageModule = createTestLanguageModule(),
  parseRubyText = plainRubyText,
  isTargetScript = () => false,
}: TestServicesOptions = {}): AppServices {
  const idGenerator = createSequentialIdGenerator();
  const settingsDependencies = {
    settingsRepository,
    clock,
    idGenerator,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
  };
  const entryDependencies: EntryDependencies = {
    entryRepository,
    cardRepository,
    categoryRepository,
    settingsRepository,
    clock,
    idGenerator,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule,
    parseRubyText,
  };
  const categoryDependencies: CategoryDependencies = {
    categoryRepository,
    entryRepository,
    clock,
    idGenerator,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule,
  };
  const reviewDependencies = {
    cardRepository,
    cardStateRepository,
    reviewLog,
    clock,
    idGenerator,
    scheduler,
  };
  const sessionDependencies = {
    cardRepository,
    cardStateRepository,
    entryRepository,
    reviewLog,
    settingsRepository,
    clock,
    userId: LOCAL_USER_ID,
  };
  return {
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
}
