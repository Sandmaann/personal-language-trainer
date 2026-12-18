import { z } from 'zod';
import { chosenCardTypes } from '../../domain/card-type-rules';
import { createCardsForEntry } from '../../domain/create-cards-for-entry';
import { EMPTY_MEDIA, MAX_FIELD_LENGTH, type Entry } from '../../domain/entry';
import { entryFieldErrorSchema, validateEntryFields } from '../../domain/entry-fields';
import { moduleIdSchema } from '../../domain/module-id';
import { uuidSchema } from '../../domain/record';
import { loadDefaultCardTypes } from './card-type-defaults';
import type { EntryDependencies } from './dependencies';

export const createEntryInputSchema = z
  .object({
    entryType: z.string(),
    fields: z.record(z.string(), z.string().max(MAX_FIELD_LENGTH)),
    categoryIds: z.array(uuidSchema),
    /** Card types the learner chose; missing means the default for type and categories. */
    cardTypes: z.array(moduleIdSchema).min(1).optional(),
  })
  .strict();
export type CreateEntryInput = z.input<typeof createEntryInputSchema>;

export const createEntryOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), entryId: uuidSchema, cardIds: z.array(uuidSchema) }),
  z.object({ ok: z.literal(false), errors: z.array(entryFieldErrorSchema).min(1) }),
]);
export type CreateEntryOutput = z.infer<typeof createEntryOutputSchema>;

/**
 * Creates a manual entry and one card per chosen card type (SPEC §6). Field errors are expected
 * (form input) and returned as values; malformed input, such as a card type of another entry
 * type, is a programming error and throws. Entry and cards are saved one after another, without
 * a shared transaction.
 */
export async function createEntry(
  dependencies: EntryDependencies,
  input: CreateEntryInput,
): Promise<CreateEntryOutput> {
  const { entryType, fields, categoryIds, cardTypes } = createEntryInputSchema.parse(input);
  const { languageModule, idGenerator, clock } = dependencies;

  const errors = validateEntryFields(languageModule, entryType, fields);
  if (errors.length > 0) return createEntryOutputSchema.parse({ ok: false, errors });

  const chosen = cardTypes
    ? chosenCardTypes(languageModule, entryType, cardTypes)
    : await loadDefaultCardTypes(dependencies, entryType, categoryIds);
  if (cardTypes && chosen.length !== new Set(cardTypes).size) {
    throw new Error(`Card types ${cardTypes.join(', ')} do not all belong to "${entryType}"`);
  }

  const now = clock.now();
  const entry: Entry = {
    id: idGenerator.newId(),
    userId: dependencies.userId,
    languagePair: dependencies.languagePair,
    createdAt: now,
    updatedAt: now,
    entryType,
    fields,
    categoryIds,
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  };
  const cards = createCardsForEntry(languageModule, entry, chosen, idGenerator.newId, now);

  await dependencies.entryRepository.save(entry);
  for (const card of cards) {
    await dependencies.cardRepository.save(card);
  }
  return createEntryOutputSchema.parse({
    ok: true,
    entryId: entry.id,
    cardIds: cards.map((card) => card.id),
  });
}
