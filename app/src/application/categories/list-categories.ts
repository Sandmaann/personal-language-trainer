import { z } from 'zod';
import { categorySchema } from '../../domain/category';
import type { CategoryRepository } from '../ports/category-repository';

export const categoryViewSchema = categorySchema.pick({
  id: true,
  name: true,
  group: true,
  kind: true,
});
export type CategoryView = z.infer<typeof categoryViewSchema>;

export const listCategoriesOutputSchema = z.object({ categories: z.array(categoryViewSchema) });
export type ListCategoriesOutput = z.infer<typeof listCategoriesOutputSchema>;

/** All categories; the UI orders them (system categories in module order). */
export async function listCategories(dependencies: {
  categoryRepository: CategoryRepository;
}): Promise<ListCategoriesOutput> {
  const categories = await dependencies.categoryRepository.list();
  return listCategoriesOutputSchema.parse({
    categories: categories.map(({ id, name, group, kind }) => ({ id, name, group, kind })),
  });
}
