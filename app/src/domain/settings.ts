import { z } from 'zod';
import { keyBindingOverridesSchema } from './key-bindings';
import { baseRecordSchema } from './record';

export const settingsValuesSchema = z.object({
  uiLanguage: z.enum(['system', 'de', 'en']),
  theme: z.enum(['system', 'light', 'dark']),
  /** Only the keys the learner changed; missing means the defaults (no migration needed). */
  keyBindings: keyBindingOverridesSchema.optional(),
  /** Entry form preselects the categories of the last created entry; missing means on. */
  preselectRecentCategories: z.boolean().optional(),
});
export type SettingsValues = z.infer<typeof settingsValuesSchema>;

export const DEFAULT_SETTINGS_VALUES: SettingsValues = { uiLanguage: 'system', theme: 'system' };

export function preselectsRecentCategories(values: SettingsValues): boolean {
  return values.preselectRecentCategories ?? true;
}

/** One settings record per user. */
export const settingsSchema = baseRecordSchema.extend(settingsValuesSchema.shape);
export type Settings = z.infer<typeof settingsSchema>;
