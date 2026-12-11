import type { Uuid } from '../../domain/record';
import type { CategoryDependencies } from './dependencies';

/**
 * Replaces `fromId` by `intoId` on every entry that has it, or only removes it without
 * `intoId`. Deleted and suspended entries are included, so no entry keeps a dangling id.
 * Returns the number of changed entries.
 */
export async function reassignEntries(
  { entryRepository, clock }: Pick<CategoryDependencies, 'entryRepository' | 'clock'>,
  fromId: Uuid,
  intoId?: Uuid,
): Promise<number> {
  const entries = await entryRepository.listByCategory(fromId);
  const now = clock.now();
  for (const entry of entries) {
    const others = entry.categoryIds.filter((id) => id !== fromId && id !== intoId);
    const categoryIds = intoId === undefined ? others : [...others, intoId];
    await entryRepository.save({ ...entry, categoryIds, updatedAt: now });
  }
  return entries.length;
}
