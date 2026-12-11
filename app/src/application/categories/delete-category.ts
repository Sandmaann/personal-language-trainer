import { z } from 'zod';
import { uuidSchema } from '../../domain/record';
import type { CategoryDependencies } from './dependencies';
import { reassignEntries } from './reassign-entries';

export const deleteCategoryInputSchema = z.object({ categoryId: uuidSchema }).strict();
export type DeleteCategoryInput = z.input<typeof deleteCategoryInputSchema>;

export const deleteCategoryOutputSchema = z.union([
  z.object({ ok: z.literal(true), changedEntries: z.number().int().nonnegative() }),
  z.object({ ok: z.literal(false), error: z.enum(['not-found', 'system']) }),
]);
export type DeleteCategoryOutput = z.infer<typeof deleteCategoryOutputSchema>;

/**
 * Removes an own category from all entries, then the category itself (hard delete). The
 * entries stay; system categories can only be hidden (SPEC §6).
 */
export async function deleteCategory(
  dependencies: CategoryDependencies,
  input: DeleteCategoryInput,
): Promise<DeleteCategoryOutput> {
  const { categoryId } = deleteCategoryInputSchema.parse(input);
  const category = await dependencies.categoryRepository.get(categoryId);
  if (!category) return deleteCategoryOutputSchema.parse({ ok: false, error: 'not-found' });
  if (category.kind === 'system') {
    return deleteCategoryOutputSchema.parse({ ok: false, error: 'system' });
  }
  const changedEntries = await reassignEntries(dependencies, categoryId);
  await dependencies.categoryRepository.remove(categoryId);
  return deleteCategoryOutputSchema.parse({ ok: true, changedEntries });
}
