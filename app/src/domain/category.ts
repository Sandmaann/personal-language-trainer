import { z } from 'zod';
import { cardTypeChoiceSchema } from './card-type-rules';
import { moduleLabelSchema, type ModuleLabel, type SystemCategory } from './language-module';
import { baseRecordSchema } from './record';

/** Longest text a learner may type for a category, group and value together. */
export const CATEGORY_TEXT_MAX_LENGTH = 100;

export const categorySchema = baseRecordSchema.extend({
  name: z.string().min(1),
  /** E.g. `Level` in `Level: N4`; `null` for a value-only category. */
  group: z.string().min(1).nullable(),
  /** System categories come from the language module and cannot be deleted (SPEC §6). */
  kind: z.enum(['system', 'own']),
  /** Reserved for a later hierarchy; categories have one level for now (SPEC §6). */
  parentId: z.null(),
  /** Left out of the category picker; only system categories are hidden, own ones are deleted. */
  hidden: z.boolean().optional(),
  /** Card types for new entries with this category, per entry type; wins over the settings. */
  cardTypes: cardTypeChoiceSchema.optional(),
});
export type Category = z.infer<typeof categorySchema>;

export interface CategoryName {
  group: string | null;
  name: string;
}

export type ParsedCategory =
  { ok: true; value: CategoryName } | { ok: false; error: 'empty' | 'too-long' };

/**
 * Reads `Group: value` or `value`. Only the first colon separates, so `Time: 10:30` keeps its
 * value; an empty group (`: N4`) means a value-only category.
 */
export function parseCategoryInput(text: string): ParsedCategory {
  const trimmed = text.trim();
  if (trimmed.length > CATEGORY_TEXT_MAX_LENGTH) return { ok: false, error: 'too-long' };
  const colon = trimmed.indexOf(':');
  const group = colon === -1 ? '' : trimmed.slice(0, colon).trim();
  const name = trimmed.slice(colon + 1).trim();
  if (name === '') return { ok: false, error: 'empty' };
  return { ok: true, value: { group: group === '' ? null : group, name } };
}

/**
 * The category the learner means by `wanted`, ignoring case. System categories also match
 * by their name in any module language, so `Niveau: N4` finds the stored `Level: N4`.
 */
export function findMatchingCategory<C extends CategoryName & { id: string }>(
  categories: readonly C[],
  wanted: CategoryName,
  systemCategories: readonly SystemCategory[],
): C | undefined {
  const wantedKey = keyOf(wanted);
  const system = new Map(systemCategories.map((category) => [category.id, category]));
  return categories.find((category) => {
    const names = [category, ...translatedNames(system.get(category.id))];
    return names.some((name) => keyOf(name) === wantedKey);
  });
}

function translatedNames(category: SystemCategory | undefined): CategoryName[] {
  if (!category) return [];
  return LABEL_LANGUAGES.map((language) => ({
    group: category.group ? (category.group[language] ?? category.group.en) : null,
    name: category.name[language] ?? category.name.en,
  }));
}

const LABEL_LANGUAGES = Object.keys(moduleLabelSchema.shape) as (keyof ModuleLabel)[];

function keyOf({ group, name }: CategoryName): string {
  return `${(group ?? '').toLocaleLowerCase()}\u0000${name.toLocaleLowerCase()}`;
}
