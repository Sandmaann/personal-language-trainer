import { z } from 'zod';
import type { Category } from '../../domain/category';
import { uuidSchema } from '../../domain/record';
import type { CategoryDependencies } from './dependencies';

export const setCategoryHiddenInputSchema = z
  .object({ categoryId: uuidSchema, hidden: z.boolean() })
  .strict();
export type SetCategoryHiddenInput = z.input<typeof setCategoryHiddenInputSchema>;

export const setCategoryHiddenOutputSchema = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.enum(['not-found', 'own']) }),
]);
export type SetCategoryHiddenOutput = z.infer<typeof setCategoryHiddenOutputSchema>;

/**
 * Hides a system category from the picker or shows it again; its entries keep it. Own
 * categories are deleted instead (SPEC §6).
 */
export async function setCategoryHidden(
  { categoryRepository, clock }: Pick<CategoryDependencies, 'categoryRepository' | 'clock'>,
  input: SetCategoryHiddenInput,
): Promise<SetCategoryHiddenOutput> {
  const { categoryId, hidden } = setCategoryHiddenInputSchema.parse(input);
  const category = await categoryRepository.get(categoryId);
  if (!category) return setCategoryHiddenOutputSchema.parse({ ok: false, error: 'not-found' });
  if (category.kind === 'own') {
    return setCategoryHiddenOutputSchema.parse({ ok: false, error: 'own' });
  }
  const next: Category = { ...category, updatedAt: clock.now() };
  // Shown categories carry no flag, like categories that were never hidden.
  if (hidden) next.hidden = true;
  else delete next.hidden;
  await categoryRepository.save(next);
  return setCategoryHiddenOutputSchema.parse({ ok: true });
}
