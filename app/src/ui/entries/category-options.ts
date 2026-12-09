import type { CategoryView } from '../../application/categories/list-categories';
import type { LanguageModule } from '../../domain/language-module';
import { useModuleLabel } from '../module-label';

export interface CategoryOption {
  id: string;
  label: string;
}

export interface CategoryGroup {
  /** `undefined` for value-only categories. */
  label: string | undefined;
  options: CategoryOption[];
}

/**
 * Groups categories for a picker. System categories show their module label in the UI
 * language and keep the module order (N5 before N4); own categories follow, as entered.
 */
export function useCategoryGroups(
  categories: readonly CategoryView[],
  languageModule: LanguageModule,
): CategoryGroup[] {
  const label = useModuleLabel();
  const systemOrder = new Map(
    languageModule.systemCategories.map((entry, index) => [entry.id, index]),
  );
  const systemLabels = new Map(languageModule.systemCategories.map((entry) => [entry.id, entry]));

  const ordered = categories.toSorted(
    (a, b) =>
      (systemOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (systemOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
      (a.group ?? '').localeCompare(b.group ?? '') ||
      a.name.localeCompare(b.name),
  );

  const groups = new Map<string, CategoryGroup>();
  for (const category of ordered) {
    const system = systemLabels.get(category.id);
    const groupLabel = system
      ? system.group
        ? label(system.group)
        : undefined
      : (category.group ?? undefined);
    const key = groupLabel ?? '';
    const group = groups.get(key) ?? { label: groupLabel, options: [] };
    group.options.push({ id: category.id, label: system ? label(system.name) : category.name });
    groups.set(key, group);
  }
  return [...groups.values()];
}
