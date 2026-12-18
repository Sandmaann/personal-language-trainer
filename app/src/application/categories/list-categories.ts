import { z } from 'zod';
import { cardTypeChoiceSchema } from '../../domain/card-type-rules';
import { categorySchema } from '../../domain/category';
import { isDeletedEntry } from '../../domain/entry';
import type { CategoryRepository } from '../ports/category-repository';
import type { EntryRepository } from '../ports/entry-repository';

export const categoryViewSchema = categorySchema
  .pick({ id: true, name: true, group: true, kind: true })
  .extend({
    hidden: z.boolean(),
    /** Entries that are not deleted; what deleting or merging the category would change. */
    entryCount: z.number().int().nonnegative(),
    /** Card types for new entries per entry type (#54); empty without a rule. */
    cardTypes: cardTypeChoiceSchema,
  });
export type CategoryView = z.infer<typeof categoryViewSchema>;

export const listCategoriesOutputSchema = z.object({ categories: z.array(categoryViewSchema) });
export type ListCategoriesOutput = z.infer<typeof listCategoriesOutputSchema>;

/** All categories; the UI orders them (system categories in module order). */
export async function listCategories(dependencies: {
  categoryRepository: CategoryRepository;
  entryRepository: EntryRepository;
}): Promise<ListCategoriesOutput> {
  const [categories, entries] = await Promise.all([
    dependencies.categoryRepository.list(),
    dependencies.entryRepository.list(),
  ]);
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (isDeletedEntry(entry)) continue;
    for (const id of entry.categoryIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return listCategoriesOutputSchema.parse({
    categories: categories.map(({ id, name, group, kind, hidden, cardTypes }) => ({
      id,
      name,
      group,
      kind,
      hidden: hidden ?? false,
      entryCount: counts.get(id) ?? 0,
      cardTypes: cardTypes ?? {},
    })),
  });
}
