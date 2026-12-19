import { createContext, useContext, type ReactNode } from 'react';
import type { Observer, Unsubscribe } from '../application/ports/observer';
import type {
  UpdateSettingsInput,
  UpdateSettingsOutput,
} from '../application/settings/update-settings';
import type { SetCardTypeDefaultInput } from '../application/settings/set-card-type-default';
import type {
  CreateCategoryInput,
  CreateCategoryOutput,
} from '../application/categories/create-category';
import type { ListCategoriesOutput } from '../application/categories/list-categories';
import type {
  RenameCategoryInput,
  RenameCategoryOutput,
} from '../application/categories/rename-category';
import type {
  MergeCategoriesInput,
  MergeCategoriesOutput,
} from '../application/categories/merge-categories';
import type {
  DeleteCategoryInput,
  DeleteCategoryOutput,
} from '../application/categories/delete-category';
import type {
  SetCategoryHiddenInput,
  SetCategoryHiddenOutput,
} from '../application/categories/set-category-hidden';
import type {
  SetCategoryCardTypesInput,
  SetCategoryCardTypesOutput,
} from '../application/categories/set-category-card-types';
import type { CreateEntryInput, CreateEntryOutput } from '../application/entries/create-entry';
import type {
  FindDuplicatesInput,
  FindDuplicatesOutput,
} from '../application/entries/find-duplicates';
import type { EntryChangeOutput, EntryIdInput } from '../application/entries/delete-entry';
import type { GetEntryInput, GetEntryOutput } from '../application/entries/get-entry';
import type {
  GetEntryProgressInput,
  GetEntryProgressOutput,
} from '../application/entries/get-entry-progress';
import type { SetEntrySuspendedInput } from '../application/entries/set-entry-suspended';
import type { UpdateEntryInput, UpdateEntryOutput } from '../application/entries/update-entry';
import type { GetRecentCategoryIdsOutput } from '../application/entries/get-recent-category-ids';
import type {
  GetCardTypeDefaultsInput,
  GetCardTypeDefaultsOutput,
} from '../application/entries/card-type-defaults';
import type { RateCardInput, RateCardOutput } from '../application/reviews/rate-card';
import type {
  UndoLastRatingInput,
  UndoLastRatingOutput,
} from '../application/reviews/undo-last-rating';
import type {
  GetSessionQueueInput,
  GetSessionQueueOutput,
} from '../application/session/get-session-queue';
import type { GetTodayOverviewOutput } from '../application/session/get-today-overview';
import type {
  GetSessionSummaryInput,
  GetSessionSummaryOutput,
} from '../application/session/get-session-summary';
import type { GetStudyCardInput, GetStudyCardOutput } from '../application/session/get-study-card';
import type {
  PreviewNextDueInput,
  PreviewNextDueOutput,
} from '../application/reviews/preview-next-due';
import type { RubySegment } from '../domain/language-extensions';
import type { LanguageModule } from '../domain/language-module';
import type { SettingsValues } from '../domain/settings';

/**
 * Use cases with their dependencies already bound by the composition root (main.tsx), plus pure
 * language functions from the module.
 */
export interface AppServices {
  watchSettings: (observer: Observer<SettingsValues>) => Unsubscribe;
  updateSettings: (input: UpdateSettingsInput) => Promise<UpdateSettingsOutput>;
  setCardTypeDefault: (input: SetCardTypeDefaultInput) => Promise<UpdateSettingsOutput>;
  /** Emits `true` once a new app version is ready. */
  watchAppUpdate: (observer: Observer<boolean>) => Unsubscribe;
  /** Activates the new version and reloads; only on the learner's request. */
  applyAppUpdate: () => Promise<void>;
  /** Ruby segments of text in the language module's notation (ADR 0008); never throws. */
  parseRubyText: (text: string) => RubySegment[];
  /** Whether text from data is in the module's script, to mark it with its `lang` (ADR 0008). */
  isTargetScript: (text: string) => boolean;
  /** The validated language module of the target language (ADR 0007), as plain data. */
  languageModule: LanguageModule;
  /** Due date a new card would get for an answer; stores nothing (dev page). */
  previewNextDue: (input: PreviewNextDueInput) => Promise<PreviewNextDueOutput>;
  createEntry: (input: CreateEntryInput) => Promise<CreateEntryOutput>;
  findDuplicates: (input: FindDuplicatesInput) => Promise<FindDuplicatesOutput>;
  getRecentCategoryIds: () => Promise<GetRecentCategoryIdsOutput>;
  getCardTypeDefaults: (input: GetCardTypeDefaultsInput) => Promise<GetCardTypeDefaultsOutput>;
  getEntry: (input: GetEntryInput) => Promise<GetEntryOutput>;
  getEntryProgress: (input: GetEntryProgressInput) => Promise<GetEntryProgressOutput>;
  listCategories: () => Promise<ListCategoriesOutput>;
  createCategory: (input: CreateCategoryInput) => Promise<CreateCategoryOutput>;
  renameCategory: (input: RenameCategoryInput) => Promise<RenameCategoryOutput>;
  mergeCategories: (input: MergeCategoriesInput) => Promise<MergeCategoriesOutput>;
  deleteCategory: (input: DeleteCategoryInput) => Promise<DeleteCategoryOutput>;
  setCategoryHidden: (input: SetCategoryHiddenInput) => Promise<SetCategoryHiddenOutput>;
  setCategoryCardTypes: (input: SetCategoryCardTypesInput) => Promise<SetCategoryCardTypesOutput>;
  updateEntry: (input: UpdateEntryInput) => Promise<UpdateEntryOutput>;
  deleteEntry: (input: EntryIdInput) => Promise<EntryChangeOutput>;
  setEntrySuspended: (input: SetEntrySuspendedInput) => Promise<EntryChangeOutput>;
  getSessionQueue: (input?: GetSessionQueueInput) => Promise<GetSessionQueueOutput>;
  getStudyCard: (input: GetStudyCardInput) => Promise<GetStudyCardOutput>;
  getTodayOverview: () => Promise<GetTodayOverviewOutput>;
  getSessionSummary: (input: GetSessionSummaryInput) => Promise<GetSessionSummaryOutput>;
  rateCard: (input: RateCardInput) => Promise<RateCardOutput>;
  undoLastRating: (input: UndoLastRatingInput) => Promise<UndoLastRatingOutput>;
}

const ServicesContext = createContext<AppServices | undefined>(undefined);

export function ServicesProvider({
  services,
  children,
}: {
  services: AppServices;
  children: ReactNode;
}) {
  return <ServicesContext value={services}>{children}</ServicesContext>;
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) {
    throw new Error('useServices must be used inside <ServicesProvider>');
  }
  return services;
}
