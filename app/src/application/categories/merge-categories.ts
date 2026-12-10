import { z } from 'zod';
import { uuidSchema } from '../../domain/record';
import type { CategoryDependencies } from './dependencies';
import { reassignEntries } from './reassign-entries';

export const mergeCategoriesInputSchema = z
  .object({ fromId: uuidSchema, intoId: uuidSchema })
  .strict();
export type MergeCategoriesInput = z.input<typeof mergeCategoriesInputSchema>;

export const mergeCategoriesOutputSchema = z.union([
  z.object({ ok: z.literal(true), changedEntries: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), error: z.enum(['not-found', 'system', 'same']) }),
]);
export type MergeCategoriesOutput = z.infer<typeof mergeCategoriesOutputSchema>;

/**
 * Moves the entries of an own category to another one (own or system) and removes it. The
 * entries are changed first, so an interruption leaves the source with fewer entries, never
 * entries pointing to a removed category.
 */
export async function mergeCategories(
  dependencies: CategoryDependencies,
  input: MergeCategoriesInput,
): Promise<MergeCategoriesOutput> {
  const { fromId, intoId } = mergeCategoriesInputSchema.parse(input);
  if (fromId === intoId) return mergeCategoriesOutputSchema.parse({ ok: false, error: 'same' });
  const { categoryRepository } = dependencies;
  const [from, into] = await Promise.all([
    categoryRepository.get(fromId),
    categoryRepository.get(intoId),
  ]);
  if (!from || !into) return mergeCategoriesOutputSchema.parse({ ok: false, error: 'not-found' });
  if (from.kind === 'system') {
    return mergeCategoriesOutputSchema.parse({ ok: false, error: 'system' });
  }
  const changedEntries = await reassignEntries(dependencies, fromId, intoId);
  await categoryRepository.remove(fromId);
  return mergeCategoriesOutputSchema.parse({ ok: true, changedEntries });
}
