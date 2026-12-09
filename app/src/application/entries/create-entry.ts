import { z } from 'zod';
import { createCardsForEntry } from '../../domain/create-cards-for-entry';
import { EMPTY_MEDIA, MAX_FIELD_LENGTH, type Entry } from '../../domain/entry';
import { entryFieldErrorSchema, validateEntryFields } from '../../domain/entry-fields';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const createEntryInputSchema = z
  .object({
    entryType: z.string(),
    fields: z.record(z.string(), z.string().max(MAX_FIELD_LENGTH)),
    categoryIds: z.array(uuidSchema),
  })
  .strict();
export type CreateEntryInput = z.input<typeof createEntryInputSchema>;

export const createEntryOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), entryId: uuidSchema, cardIds: z.array(uuidSchema) }),
  z.object({ ok: z.literal(false), errors: z.array(entryFieldErrorSchema).min(1) }),
]);
export type CreateEntryOutput = z.infer<typeof createEntryOutputSchema>;

/**
 * Creates a manual entry and one card per card type of its entry type (SPEC §6). Field errors
 * are expected (form input) and returned as values; malformed input is a programming error and
 * throws. Entry and cards are saved one after another, without a shared transaction.
 */
export async function createEntry(
  dependencies: EntryDependencies,
  input: CreateEntryInput,
): Promise<CreateEntryOutput> {
  const { entryType, fields, categoryIds } = createEntryInputSchema.parse(input);
  const { languageModule, idGenerator, clock } = dependencies;

  const errors = validateEntryFields(languageModule, entryType, fields);
  if (errors.length > 0) return createEntryOutputSchema.parse({ ok: false, errors });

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
  const cards = createCardsForEntry(languageModule, entry, idGenerator.newId);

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
