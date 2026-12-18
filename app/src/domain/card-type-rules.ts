import { z } from 'zod';
import { isActiveCard, type Card } from './card';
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
  settings: { cardTypeDefaults?: CardTypeChoice | undefined };
  /** The entry's categories; each may carry a rule. */
  categories: readonly { cardTypes?: CardTypeChoice | undefined }[];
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

export interface CardChanges<C> {
  /** Card types the entry has no card for yet; they start without progress. */
  create: string[];
  /** Active cards whose direction was removed. */
  suspend: C[];
  /** Suspended cards whose direction was chosen again; they keep their progress. */
  resume: C[];
}

/** What to change so that exactly the wanted card types of an entry are active. */
export function planCardChanges<C extends Pick<Card, 'cardType' | 'suspended'>>(
  existing: readonly C[],
  wanted: readonly string[],
): CardChanges<C> {
  const wantedTypes = new Set(wanted);
  const existingTypes = new Set(existing.map((card) => card.cardType));
  return {
    create: wanted.filter((type) => !existingTypes.has(type)),
    suspend: existing.filter((card) => isActiveCard(card) && !wantedTypes.has(card.cardType)),
    resume: existing.filter((card) => !isActiveCard(card) && wantedTypes.has(card.cardType)),
  };
}

/**
 * `choice` with the card types of one entry type replaced, or removed when `cardTypeIds` is
 * `undefined`. `undefined` once no entry type is left, so records store no empty rule.
 */
export function withCardTypeChoice(
  choice: CardTypeChoice | undefined,
  entryType: string,
  cardTypeIds: readonly string[] | undefined,
): CardTypeChoice | undefined {
  const next = Object.fromEntries(
    Object.entries(choice ?? {}).filter(([type]) => type !== entryType),
  );
  if (cardTypeIds) next[entryType] = [...cardTypeIds];
  return Object.keys(next).length > 0 ? next : undefined;
}
