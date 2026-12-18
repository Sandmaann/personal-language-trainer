import { z } from 'zod';
import { cardTypeChoiceSchema } from './card-type-rules';
import { keyBindingOverridesSchema } from './key-bindings';
import { baseRecordSchema } from './record';

export const DEFAULT_NEW_CARDS_PER_DAY = 10;
export const MAX_NEW_CARDS_PER_DAY = 100;

/** Optional parts of the session summary, each can be switched off. */
export const SUMMARY_PARTS = ['answers', 'help', 'time', 'stacks'] as const;
export type SummaryPart = (typeof SUMMARY_PARTS)[number];

const newCardsPerDaySchema = z.number().int().min(0).max(MAX_NEW_CARDS_PER_DAY);

export const settingsValuesSchema = z.object({
  uiLanguage: z.enum(['system', 'de', 'en']),
  theme: z.enum(['system', 'light', 'dark']),
  /** Only the keys the learner changed; missing means the defaults (no migration needed). */
  keyBindings: keyBindingOverridesSchema.optional(),
  /** Entry form preselects the categories of the last created entry; missing means on. */
  preselectRecentCategories: z.boolean().optional(),
  /** New cards per study day; missing means the default (ADR 0010). */
  newCardsPerDay: newCardsPerDaySchema.optional(),
  /** Hard as the first answer counts as known in the session summary; missing means on. */
  hardCountsAsKnown: z.boolean().optional(),
  /** Parts of the session summary the learner switched off; missing means all shown. */
  hiddenSummaryParts: z
    .array(z.enum(['answers', 'help', 'time', 'stacks']))
    .max(4)
    .optional(),
  /** Card types for new entries per entry type; missing entry types use the module default. */
  cardTypeDefaults: cardTypeChoiceSchema.optional(),
});
export type SettingsValues = z.infer<typeof settingsValuesSchema>;

export const DEFAULT_SETTINGS_VALUES: SettingsValues = { uiLanguage: 'system', theme: 'system' };

export function newCardsPerDay(values: SettingsValues): number {
  return values.newCardsPerDay ?? DEFAULT_NEW_CARDS_PER_DAY;
}

/** A typed number of new cards per day, or undefined if it is not a whole number in range. */
export function parseNewCardsPerDay(text: string): number | undefined {
  if (!/^\d+$/u.test(text.trim())) return undefined;
  const parsed = newCardsPerDaySchema.safeParse(Number(text));
  return parsed.success ? parsed.data : undefined;
}

export function hardCountsAsKnown(values: SettingsValues): boolean {
  return values.hardCountsAsKnown ?? true;
}

export function showsSummaryPart(values: SettingsValues, part: SummaryPart): boolean {
  return !(values.hiddenSummaryParts ?? []).includes(part);
}

export function preselectsRecentCategories(values: SettingsValues): boolean {
  return values.preselectRecentCategories ?? true;
}

/** One settings record per user. */
export const settingsSchema = baseRecordSchema.extend(settingsValuesSchema.shape);
export type Settings = z.infer<typeof settingsSchema>;
