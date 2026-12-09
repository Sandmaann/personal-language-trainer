import { z } from 'zod';
import { isDeletedEntry } from '../../domain/entry';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const getRecentCategoryIdsOutputSchema = z.object({ categoryIds: z.array(uuidSchema) });
export type GetRecentCategoryIdsOutput = z.infer<typeof getRecentCategoryIdsOutputSchema>;

/** Categories of the most recently created entry: the form preselects them (#13). */
export async function getRecentCategoryIds(
  dependencies: Pick<EntryDependencies, 'entryRepository'>,
): Promise<GetRecentCategoryIdsOutput> {
  const entries = (await dependencies.entryRepository.list()).filter(
    (entry) => !isDeletedEntry(entry),
  );
  const latest = entries.reduce<(typeof entries)[number] | undefined>(
    (newest, entry) => (!newest || entry.createdAt > newest.createdAt ? entry : newest),
    undefined,
  );
  return getRecentCategoryIdsOutputSchema.parse({ categoryIds: latest?.categoryIds ?? [] });
}
