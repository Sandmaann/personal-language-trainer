import { z } from 'zod';
import { keyBindingOverridesSchema } from './key-bindings';
import { baseRecordSchema } from './record';
import { DEFAULT_NEW_CARDS_PER_DAY, MAX_NEW_CARDS_PER_DAY } from './session-queue';

export const settingsValuesSchema = z.object({
  uiLanguage: z.enum(['system', 'de', 'en']),
  theme: z.enum(['system', 'light', 'dark']),
  /** Only the keys the learner changed; missing means the defaults (no migration needed). */
  keyBindings: keyBindingOverridesSchema.optional(),
  /** Entry form preselects the categories of the last created entry; missing means on. */
  preselectRecentCategories: z.boolean().optional(),
  /** New cards per study day; missing means the default (ADR 0010). */
  newCardsPerDay: z.number().int().min(0).max(MAX_NEW_CARDS_PER_DAY).optional(),
});
export type SettingsValues = z.infer<typeof settingsValuesSchema>;

export const DEFAULT_SETTINGS_VALUES: SettingsValues = { uiLanguage: 'system', theme: 'system' };

export function newCardsPerDay(values: SettingsValues): number {
  return values.newCardsPerDay ?? DEFAULT_NEW_CARDS_PER_DAY;
}

export function preselectsRecentCategories(values: SettingsValues): boolean {
  return values.preselectRecentCategories ?? true;
}

/** One settings record per user. */
export const settingsSchema = baseRecordSchema.extend(settingsValuesSchema.shape);
export type Settings = z.infer<typeof settingsSchema>;
