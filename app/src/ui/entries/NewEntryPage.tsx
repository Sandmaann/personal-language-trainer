import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { CategoryView } from '../../application/categories/list-categories';
import type { EntryFieldError } from '../../domain/entry-fields';
import { duplicateKeyFields } from '../../domain/duplicate-entries';
import { preselectsRecentCategories } from '../../domain/settings';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';
import { useCategoryGroups } from './category-options';
import { EntryForm, type DuplicateHint, type EntryFormValue } from './EntryForm';

export function NewEntryPage() {
  const { t } = useTranslation();
  const services = useServices();
  const { languageModule } = services;
  const settings = useWatch(services.watchSettings);
  const firstType = languageModule.entryTypes[0]?.id ?? '';

  const [value, setValue] = useState<EntryFormValue>({
    entryType: firstType,
    fields: {},
    categoryIds: [],
  });
  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateHint[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const categoryGroups = useCategoryGroups(categories, languageModule);
  const preselect = settings.status === 'ready' && preselectsRecentCategories(settings.value);

  useEffect(() => {
    let active = true;
    void services.listCategories().then((result) => {
      if (active) setCategories(result.categories);
    });
    return () => {
      active = false;
    };
  }, [services]);

  useEffect(() => {
    if (!preselect) return;
    let active = true;
    void services.getRecentCategoryIds().then((result) => {
      if (active) setValue((current) => ({ ...current, categoryIds: result.categoryIds }));
    });
    return () => {
      active = false;
    };
  }, [services, preselect]);

  // Local data, so the check runs on every change without a delay.
  useEffect(() => {
    let active = true;
    void findHints(services, value).then((hints) => {
      if (active) setDuplicates(hints);
    });
    return () => {
      active = false;
    };
  }, [services, value]);

  const submit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await services.createEntry(value);
      if (!result.ok) {
        setErrors(fieldErrors(result.errors, t('entries.missing')));
        return;
      }
      setErrors({});
      setSaved(result.entryId);
      // Keep type and categories for the next entry; only the content starts empty.
      setValue((current) => ({ ...current, fields: {} }));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>{t('entries.newHeading')}</h1>
      {saved && (
        <p role="status">
          {t('entries.saved')} <Link to={`/entries/${saved}`}>{t('entries.showSaved')}</Link>
        </p>
      )}
      {failed && <p role="alert">{t('entries.saveFailed')}</p>}
      <EntryForm
        entryTypes={languageModule.entryTypes}
        value={value}
        onChange={(next) => {
          setValue(next);
          setSaved(undefined);
        }}
        onSubmit={() => {
          void submit();
        }}
        categoryGroups={categoryGroups}
        duplicates={duplicates}
        errors={errors}
        submitLabel={t('entries.save')}
        allowTypeChange
        targetLanguage={languageModule.language}
        busy={busy}
      />
    </>
  );
}

async function findHints(
  services: ReturnType<typeof useServices>,
  value: EntryFormValue,
): Promise<DuplicateHint[]> {
  const entryType = services.languageModule.entryTypes.find((type) => type.id === value.entryType);
  const main = entryType ? duplicateKeyFields(entryType).main : undefined;
  if (!main || Object.values(value.fields).every((text) => text.trim() === '')) return [];

  const { matches } = await services.findDuplicates({
    entryType: value.entryType,
    fields: value.fields,
  });
  const found = await Promise.all(
    matches.map((match) => services.getEntry({ entryId: match.entryId })),
  );
  return matches.flatMap((match, index) => {
    const result = found[index];
    return result?.ok ? [{ ...match, text: result.entry.fields[main] ?? '' }] : [];
  });
}

function fieldErrors(errors: readonly EntryFieldError[], missing: string): Record<string, string> {
  return Object.fromEntries(
    errors.flatMap((error) => (error.reason === 'missing-field' ? [[error.field, missing]] : [])),
  );
}
