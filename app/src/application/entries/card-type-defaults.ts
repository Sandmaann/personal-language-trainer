import { z } from 'zod';
import { defaultCardTypes } from '../../domain/card-type-rules';
import { uuidSchema } from '../../domain/record';
import { DEFAULT_SETTINGS_VALUES } from '../../domain/settings';
import type { EntryDependencies } from './dependencies';

export const getCardTypeDefaultsInputSchema = z
  .object({ entryType: z.string(), categoryIds: z.array(uuidSchema) })
  .strict();
export type GetCardTypeDefaultsInput = z.input<typeof getCardTypeDefaultsInputSchema>;

export const getCardTypeDefaultsOutputSchema = z.object({ cardTypes: z.array(z.string()) });
export type GetCardTypeDefaultsOutput = z.infer<typeof getCardTypeDefaultsOutputSchema>;

type CardTypeDefaultsDependencies = Pick<
  EntryDependencies,
  'categoryRepository' | 'settingsRepository' | 'languageModule' | 'userId'
>;

/** Card types a new entry of this type with these categories gets by default (SPEC §6). */
export async function getCardTypeDefaults(
  dependencies: CardTypeDefaultsDependencies,
  input: GetCardTypeDefaultsInput,
): Promise<GetCardTypeDefaultsOutput> {
  const { entryType, categoryIds } = getCardTypeDefaultsInputSchema.parse(input);
  return getCardTypeDefaultsOutputSchema.parse({
    cardTypes: await loadDefaultCardTypes(dependencies, entryType, categoryIds),
  });
}

export async function loadDefaultCardTypes(
  dependencies: CardTypeDefaultsDependencies,
  entryType: string,
  categoryIds: readonly string[],
): Promise<string[]> {
  const wanted = new Set(categoryIds);
  const [settings, categories] = await Promise.all([
    dependencies.settingsRepository.get(dependencies.userId),
    dependencies.categoryRepository.list(),
  ]);
  return defaultCardTypes(dependencies.languageModule, entryType, {
    settings: settings ?? DEFAULT_SETTINGS_VALUES,
    categories: categories.filter((category) => wanted.has(category.id)),
  });
}
