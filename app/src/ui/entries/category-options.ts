import type { CategoryView } from '../../application/categories/list-categories';
import type { LanguageModule } from '../../domain/language-module';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';

export interface CategoryOption {
  id: string;
  label: string;
  /** The module's language tag for own categories written in its script, e.g. `料理`. */
  lang: string | undefined;
  /** Hidden system categories are only offered while assigned. */
  hidden: boolean;
  /** `Group: value` as the learner would type it, for searching. */
  fullLabel: string;
}

export interface CategoryGroup {
  /** `undefined` for value-only categories. */
  label: string | undefined;
  lang: string | undefined;
  options: CategoryOption[];
}

/**
 * Groups categories for a picker. System categories show their module label in the UI
 * language and keep the module order (N5 before N4); own categories follow, as entered, with
 * the module's `lang` when written in its script.
 */
export function useCategoryGroups(
  categories: readonly CategoryView[],
  languageModule: LanguageModule,
): CategoryGroup[] {
  const label = useModuleLabel();
  const { isTargetScript } = useServices();
  const langOf = (text: string | undefined) =>
    text !== undefined && isTargetScript(text) ? languageModule.language : undefined;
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
    const group = groups.get(key) ?? {
      label: groupLabel,
      lang: system ? undefined : langOf(groupLabel),
      options: [],
    };
    const optionLabel = system ? label(system.name) : category.name;
    group.options.push({
      id: category.id,
      label: optionLabel,
      lang: system ? undefined : langOf(optionLabel),
      hidden: category.hidden,
      fullLabel: groupLabel ? `${groupLabel}: ${optionLabel}` : optionLabel,
    });
    groups.set(key, group);
  }
  return [...groups.values()];
}
