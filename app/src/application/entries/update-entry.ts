import { z } from 'zod';
import type { Card } from '../../domain/card';
import { chosenCardTypes, planCardChanges } from '../../domain/card-type-rules';
import { createCardsForEntry } from '../../domain/create-cards-for-entry';
import { isDeletedEntry, MAX_FIELD_LENGTH } from '../../domain/entry';
import { entryFieldErrorSchema, validateEntryFields } from '../../domain/entry-fields';
import { moduleIdSchema } from '../../domain/module-id';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const updateEntryInputSchema = z
  .object({
    entryId: uuidSchema,
    fields: z.record(z.string(), z.string().max(MAX_FIELD_LENGTH)),
    categoryIds: z.array(uuidSchema),
    /** Card types that should have an active card; missing leaves the cards as they are. */
    cardTypes: z.array(moduleIdSchema).min(1).optional(),
  })
  .strict();
export type UpdateEntryInput = z.input<typeof updateEntryInputSchema>;

export const updateEntryOutputSchema = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
  z.object({
    ok: z.literal(false),
    error: z.literal('invalid-fields'),
    errors: z.array(entryFieldErrorSchema).min(1),
  }),
]);
export type UpdateEntryOutput = z.infer<typeof updateEntryOutputSchema>;

/**
 * Changes fields, categories and practice directions of an entry. Existing cards keep their
 * state and log, so progress is kept; the entry type cannot change because the cards depend on
 * it (ADR 0011). A new direction gets a fresh card, a removed one is suspended, and a removed
 * one chosen again resumes with its progress (#54). A card type of another entry type is a
 * programming error and throws.
 */
export async function updateEntry(
  dependencies: Pick<
    EntryDependencies,
    'entryRepository' | 'cardRepository' | 'languageModule' | 'clock' | 'idGenerator'
  >,
  input: UpdateEntryInput,
): Promise<UpdateEntryOutput> {
  const { entryId, fields, categoryIds, cardTypes } = updateEntryInputSchema.parse(input);
  const { languageModule, clock } = dependencies;
  const entry = await dependencies.entryRepository.get(entryId);
  if (!entry || isDeletedEntry(entry)) {
    return updateEntryOutputSchema.parse({ ok: false, error: 'not-found' });
  }
  const errors = validateEntryFields(languageModule, entry.entryType, fields);
  if (errors.length > 0) {
    return updateEntryOutputSchema.parse({ ok: false, error: 'invalid-fields', errors });
  }
  const chosen = cardTypes && chosenCardTypes(languageModule, entry.entryType, cardTypes);
  if (cardTypes && chosen?.length !== new Set(cardTypes).size) {
    throw new Error(`Card types ${cardTypes.join(', ')} do not all belong to "${entry.entryType}"`);
  }

  const now = clock.now();
  await dependencies.entryRepository.save({ ...entry, fields, categoryIds, updatedAt: now });
  if (!chosen) return updateEntryOutputSchema.parse({ ok: true });

  const changes = planCardChanges(await dependencies.cardRepository.listByEntry(entryId), chosen);
  const changed: Card[] = [
    ...createCardsForEntry(
      languageModule,
      entry,
      changes.create,
      dependencies.idGenerator.newId,
      now,
    ),
    ...changes.suspend.map((card) => ({ ...card, suspended: true, updatedAt: now })),
    ...changes.resume.map((card) => ({ ...card, suspended: false, updatedAt: now })),
  ];
  for (const card of changed) await dependencies.cardRepository.save(card);
  return updateEntryOutputSchema.parse({ ok: true });
}
