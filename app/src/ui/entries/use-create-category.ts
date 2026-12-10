import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useServices } from '../services-context';

/**
 * Adds a category typed in the entry form. `onCreated` gets the new or matching category, so
 * the page can reload the list and select it; the error is translated for the picker.
 */
export function useCreateCategory(onCreated: (categoryId: string) => Promise<void>) {
  const { t } = useTranslation();
  const services = useServices();
  const [error, setError] = useState<string | undefined>(undefined);
  // A double click or key repeat would otherwise add the same category twice: both calls
  // find no match before either has saved.
  const pending = useRef(false);

  const create = async (text: string): Promise<boolean> => {
    if (pending.current) return false;
    pending.current = true;
    try {
      const output = await services.createCategory({ text });
      if (!output.ok) {
        setError(t(`entries.categoryPicker.${output.error}`));
        return false;
      }
      await onCreated(output.categoryId);
      setError(undefined);
      return true;
    } catch {
      setError(t('entries.categoryPicker.failed'));
      return false;
    } finally {
      pending.current = false;
    }
  };

  return { create, error };
}

/** Adds the id unless it is already selected. */
export function withId(categoryIds: readonly string[], categoryId: string): string[] {
  return categoryIds.includes(categoryId) ? [...categoryIds] : [...categoryIds, categoryId];
}
