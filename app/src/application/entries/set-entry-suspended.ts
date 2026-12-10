import { z } from 'zod';
import { isDeletedEntry } from '../../domain/entry';
import { uuidSchema } from '../../domain/record';
import { entryChangeOutputSchema, type EntryChangeOutput } from './delete-entry';
import type { EntryDependencies } from './dependencies';

export const setEntrySuspendedInputSchema = z
  .object({ entryId: uuidSchema, suspended: z.boolean() })
  .strict();
export type SetEntrySuspendedInput = z.input<typeof setEntrySuspendedInputSchema>;

/** Suspends or resumes all cards of an entry; progress is kept (ADR 0011). */
export async function setEntrySuspended(
  dependencies: Pick<EntryDependencies, 'entryRepository' | 'clock'>,
  input: SetEntrySuspendedInput,
): Promise<EntryChangeOutput> {
  const { entryId, suspended } = setEntrySuspendedInputSchema.parse(input);
  const entry = await dependencies.entryRepository.get(entryId);
  if (!entry || isDeletedEntry(entry)) {
    return entryChangeOutputSchema.parse({ ok: false, error: 'not-found' });
  }
  await dependencies.entryRepository.save({
    ...entry,
    suspended,
    updatedAt: dependencies.clock.now(),
  });
  return entryChangeOutputSchema.parse({ ok: true });
}
