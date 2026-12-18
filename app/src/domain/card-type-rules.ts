import { z } from 'zod';
import { cardTypesForEntryType, isCreatedByDefault, type LanguageModule } from './language-module';
import { moduleIdSchema } from './module-id';

/**
 * Card types chosen per entry type, e.g. `{ vocabulary: ['vocabulary-recognition'] }`. Used for
 * the learner's default per entry type (settings) and for the rule of a category.
 */
export const cardTypeChoiceSchema = z.record(
  moduleIdSchema,
  z.array(moduleIdSchema).min(1).max(50),
);
export type CardTypeChoice = z.infer<typeof cardTypeChoiceSchema>;

export interface CardTypeRuleSources {
  /** The learner's default per entry type. */
  settings: { cardTypeDefaults?: CardTypeChoice };
  /** The entry's categories; each may carry a rule. */
  categories: readonly { cardTypes?: CardTypeChoice }[];
}

/**
 * Card types a new entry gets unless the learner changes them, as IDs in module order (SPEC §6).
 * Category rules win over the setting, the setting over the module. Several categories with
 * rules add up, so a direction is created as soon as one of them asks for it. IDs the module no
 * longer knows are ignored; a rule left empty by that falls through to the next source.
 */
export function defaultCardTypes(
  module: Pick<LanguageModule, 'cardTypes'>,
  entryType: string,
  { settings, categories }: CardTypeRuleSources,
): string[] {
  const fromCategories = chosenCardTypes(
    module,
    entryType,
    categories.flatMap((category) => category.cardTypes?.[entryType] ?? []),
  );
  if (fromCategories.length > 0) return fromCategories;

  const fromSettings = chosenCardTypes(
    module,
    entryType,
    settings.cardTypeDefaults?.[entryType] ?? [],
  );
  if (fromSettings.length > 0) return fromSettings;

  return cardTypesForEntryType(module, entryType)
    .filter(isCreatedByDefault)
    .map((type) => type.id);
}

/** The given card type IDs that belong to the entry type, without duplicates, in module order. */
export function chosenCardTypes(
  module: Pick<LanguageModule, 'cardTypes'>,
  entryType: string,
  ids: readonly string[],
): string[] {
  const wanted = new Set(ids);
  return cardTypesForEntryType(module, entryType)
    .filter((type) => wanted.has(type.id))
    .map((type) => type.id);
}
