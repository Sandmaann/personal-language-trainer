import { z } from 'zod';
import { isDeletedEntry, MAX_FIELD_LENGTH } from '../../domain/entry';
import { entryFieldErrorSchema, validateEntryFields } from '../../domain/entry-fields';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const updateEntryInputSchema = z
  .object({
    entryId: uuidSchema,
    fields: z.record(z.string(), z.string().max(MAX_FIELD_LENGTH)),
    categoryIds: z.array(uuidSchema),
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
 * Changes fields and categories of an entry. Cards, card state and the log stay as they are,
 * so progress is kept; the entry type cannot change because the cards depend on it (ADR 0011).
 */
export async function updateEntry(
  dependencies: Pick<EntryDependencies, 'entryRepository' | 'languageModule' | 'clock'>,
  input: UpdateEntryInput,
): Promise<UpdateEntryOutput> {
  const { entryId, fields, categoryIds } = updateEntryInputSchema.parse(input);
  const entry = await dependencies.entryRepository.get(entryId);
  if (!entry || isDeletedEntry(entry)) {
    return updateEntryOutputSchema.parse({ ok: false, error: 'not-found' });
  }
  const errors = validateEntryFields(dependencies.languageModule, entry.entryType, fields);
  if (errors.length > 0) {
    return updateEntryOutputSchema.parse({ ok: false, error: 'invalid-fields', errors });
  }
  await dependencies.entryRepository.save({
    ...entry,
    fields,
    categoryIds,
    updatedAt: dependencies.clock.now(),
  });
  return updateEntryOutputSchema.parse({ ok: true });
}
