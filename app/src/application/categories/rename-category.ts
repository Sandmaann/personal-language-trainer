import { z } from 'zod';
import { findMatchingCategory, parseCategoryInput } from '../../domain/category';
import { uuidSchema } from '../../domain/record';
import { categoryTextErrorSchema, categoryTextSchema } from './category-text';
import type { CategoryDependencies } from './dependencies';

export const renameCategoryInputSchema = z
  .object({ categoryId: uuidSchema, text: categoryTextSchema })
  .strict();
export type RenameCategoryInput = z.input<typeof renameCategoryInputSchema>;

export const renameCategoryOutputSchema = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.enum(['not-found', 'system']) }),
  z.object({ ok: z.literal(false), error: categoryTextErrorSchema }),
  /** Another category has this name; the learner can merge instead. */
  z.object({ ok: z.literal(false), error: z.literal('name-taken'), existingId: uuidSchema }),
]);
export type RenameCategoryOutput = z.infer<typeof renameCategoryOutputSchema>;

/** Renames an own category; system categories keep the module's translated names. */
export async function renameCategory(
  { categoryRepository, languageModule, clock }: CategoryDependencies,
  input: RenameCategoryInput,
): Promise<RenameCategoryOutput> {
  const { categoryId, text } = renameCategoryInputSchema.parse(input);
  const category = await categoryRepository.get(categoryId);
  if (!category) return renameCategoryOutputSchema.parse({ ok: false, error: 'not-found' });
  if (category.kind === 'system') {
    return renameCategoryOutputSchema.parse({ ok: false, error: 'system' });
  }
  const parsed = parseCategoryInput(text);
  if (!parsed.ok) return renameCategoryOutputSchema.parse(parsed);

  const others = (await categoryRepository.list()).filter((other) => other.id !== categoryId);
  const taken = findMatchingCategory(others, parsed.value, languageModule.systemCategories);
  if (taken) {
    return renameCategoryOutputSchema.parse({
      ok: false,
      error: 'name-taken',
      existingId: taken.id,
    });
  }
  await categoryRepository.save({ ...category, ...parsed.value, updatedAt: clock.now() });
  return renameCategoryOutputSchema.parse({ ok: true });
}
