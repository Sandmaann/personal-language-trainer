import { z } from 'zod';
import { findMatchingCategory, parseCategoryInput } from '../../domain/category';
import { uuidSchema } from '../../domain/record';
import { categoryTextErrorSchema, categoryTextSchema } from './category-text';
import type { CategoryDependencies } from './dependencies';

export const createCategoryInputSchema = z.object({ text: categoryTextSchema }).strict();
export type CreateCategoryInput = z.input<typeof createCategoryInputSchema>;

export const createCategoryOutputSchema = z.union([
  z.object({ ok: z.literal(true), categoryId: uuidSchema, created: z.boolean() }),
  z.object({ ok: z.literal(false), error: categoryTextErrorSchema }),
]);
export type CreateCategoryOutput = z.infer<typeof createCategoryOutputSchema>;

/**
 * Creates an own category from `Group: value` or `value`. If the learner means an existing
 * one, also a hidden system category, it returns that one instead of a duplicate.
 */
export async function createCategory(
  dependencies: CategoryDependencies,
  input: CreateCategoryInput,
): Promise<CreateCategoryOutput> {
  const { text } = createCategoryInputSchema.parse(input);
  const parsed = parseCategoryInput(text);
  if (!parsed.ok) return createCategoryOutputSchema.parse(parsed);

  const { categoryRepository, languageModule, clock, idGenerator } = dependencies;
  const existing = findMatchingCategory(
    await categoryRepository.list(),
    parsed.value,
    languageModule.systemCategories,
  );
  if (existing) {
    return createCategoryOutputSchema.parse({ ok: true, categoryId: existing.id, created: false });
  }

  const now = clock.now();
  const id = idGenerator.newId();
  await categoryRepository.save({
    id,
    userId: dependencies.userId,
    languagePair: dependencies.languagePair,
    createdAt: now,
    updatedAt: now,
    ...parsed.value,
    kind: 'own',
    parentId: null,
  });
  return createCategoryOutputSchema.parse({ ok: true, categoryId: id, created: true });
}
