import { z } from 'zod';
import { baseRecordSchema } from './record';

export const settingsValuesSchema = z.object({
  uiLanguage: z.enum(['system', 'de', 'en']),
  theme: z.enum(['system', 'light', 'dark']),
});
export type SettingsValues = z.infer<typeof settingsValuesSchema>;

export const DEFAULT_SETTINGS_VALUES: SettingsValues = { uiLanguage: 'system', theme: 'system' };

/** One settings record per user. */
export const settingsSchema = baseRecordSchema.extend(settingsValuesSchema.shape);
export type Settings = z.infer<typeof settingsSchema>;
