import { z } from 'zod';
import { isDeletedEntry } from '../../domain/entry';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const entryIdInputSchema = z.object({ entryId: uuidSchema }).strict();
export type EntryIdInput = z.input<typeof entryIdInputSchema>;

export const entryChangeOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
]);
export type EntryChangeOutput = z.infer<typeof entryChangeOutputSchema>;

/** Marks the entry as deleted; cards and log events stay (ADR 0011). */
export async function deleteEntry(
  dependencies: Pick<EntryDependencies, 'entryRepository' | 'clock'>,
  input: EntryIdInput,
): Promise<EntryChangeOutput> {
  const { entryId } = entryIdInputSchema.parse(input);
  const entry = await dependencies.entryRepository.get(entryId);
  if (!entry || isDeletedEntry(entry)) {
    return entryChangeOutputSchema.parse({ ok: false, error: 'not-found' });
  }
  const now = dependencies.clock.now();
  await dependencies.entryRepository.save({ ...entry, deletedAt: now, updatedAt: now });
  return entryChangeOutputSchema.parse({ ok: true });
}
