import { z } from 'zod';
import { chosenCardTypes, withCardTypeChoice } from '../../domain/card-type-rules';
import type { Category } from '../../domain/category';
import { moduleIdSchema } from '../../domain/module-id';
import { uuidSchema } from '../../domain/record';
import type { CategoryDependencies } from './dependencies';

export const setCategoryCardTypesInputSchema = z
  .object({
    categoryId: uuidSchema,
    entryType: moduleIdSchema,
    /** `null` removes the category's rule for this entry type. */
    cardTypes: z.array(moduleIdSchema).min(1).nullable(),
  })
  .strict();
export type SetCategoryCardTypesInput = z.input<typeof setCategoryCardTypesInputSchema>;

export const setCategoryCardTypesOutputSchema = z.union([
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
]);
export type SetCategoryCardTypesOutput = z.infer<typeof setCategoryCardTypesOutputSchema>;

/**
 * Sets which card types new entries of one entry type get when they have this category
 * (SPEC §6, #54). Works for system and own categories; existing entries keep their cards. A card
 * type of another entry type is a programming error and throws.
 */
export async function setCategoryCardTypes(
  {
    categoryRepository,
    clock,
    languageModule,
  }: Pick<CategoryDependencies, 'categoryRepository' | 'clock' | 'languageModule'>,
  input: SetCategoryCardTypesInput,
): Promise<SetCategoryCardTypesOutput> {
  const { categoryId, entryType, cardTypes } = setCategoryCardTypesInputSchema.parse(input);
  if (cardTypes) {
    const chosen = chosenCardTypes(languageModule, entryType, cardTypes);
    if (chosen.length !== new Set(cardTypes).size) {
      throw new Error(`Card types ${cardTypes.join(', ')} do not all belong to "${entryType}"`);
    }
  }
  const category = await categoryRepository.get(categoryId);
  if (!category) return setCategoryCardTypesOutputSchema.parse({ ok: false, error: 'not-found' });

  const next: Category = { ...category, updatedAt: clock.now() };
  const rule = withCardTypeChoice(
    category.cardTypes,
    entryType,
    cardTypes ? chosenCardTypes(languageModule, entryType, cardTypes) : undefined,
  );
  if (rule) next.cardTypes = rule;
  else delete next.cardTypes;
  await categoryRepository.save(next);
  return setCategoryCardTypesOutputSchema.parse({ ok: true });
}
