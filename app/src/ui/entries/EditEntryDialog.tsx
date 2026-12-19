import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CategoryView } from '../../application/categories/list-categories';
import type { EntryView } from '../../application/entries/get-entry';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { Dialog } from '../components/Dialog';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';
import { useCategoryGroups } from './category-options';
import { useCreateCategory, withId } from './use-create-category';
import styles from './EditEntryDialog.module.css';
import { EntryForm, type DuplicateHint, type EntryFormValue } from './EntryForm';
import { fieldErrors } from './field-errors';

export interface EditEntryDialogProps {
  entryId: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
  onSuspendedChange: (suspended: boolean) => void;
}

/**
 * Edit, suspend or delete one entry in a dialog (ADR 0011), from the entry page and from the
 * study session. Cards and progress are kept.
 */
export function EditEntryDialog({ open, onClose, ...props }: EditEntryDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} title={t('entries.edit.heading')} onClose={onClose}>
      {/* Mounted only while open, so every opening starts from the stored entry. */}
      {open && <EditEntry {...props} />}
    </Dialog>
  );
}

type EditEntryProps = Omit<EditEntryDialogProps, 'open' | 'onClose'>;

function EditEntry({ entryId, onSaved, onDeleted, onSuspendedChange }: EditEntryProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const services = useServices();
  const { languageModule } = services;
  const [entry, setEntry] = useState<EntryView | 'not-found' | undefined>(undefined);
  const [value, setValue] = useState<EntryFormValue | undefined>(undefined);
  const [categories, setCategories] = useState<CategoryView[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateHint[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const categoryGroups = useCategoryGroups(categories, languageModule);
  const categoryCreation = useCreateCategory(async (categoryId) => {
    setCategories((await services.listCategories()).categories);
    setValue(
      (current) => current && { ...current, categoryIds: withId(current.categoryIds, categoryId) },
    );
  });

  useEffect(() => {
    let active = true;
    Promise.all([services.getEntry({ entryId }), services.listCategories()]).then(
      ([result, list]) => {
        if (!active) return;
        setCategories(list.categories);
        if (!result.ok) {
          setEntry('not-found');
          return;
        }
        setEntry(result.entry);
        const { entryType, fields, categoryIds, cardTypes } = result.entry;
        setValue({ entryType, fields, categoryIds, cardTypes });
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [services, entryId]);

  useEffect(() => {
    if (!value) return;
    let active = true;
    services
      .findDuplicates({ entryType: value.entryType, fields: value.fields, excludeEntryId: entryId })
      .then(
        (result) => {
          if (active) setDuplicates(result.matches);
        },
        () => {
          if (active) setFailed(true);
        },
      );
    return () => {
      active = false;
    };
  }, [services, value, entryId]);

  // Runs a change and reports a storage failure instead of failing silently.
  const run = async (change: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await change();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      if (!value) return;
      const result = await services.updateEntry({
        entryId,
        fields: value.fields,
        categoryIds: value.categoryIds,
        // An entry whose cards are all gone keeps it that way instead of failing to save.
        ...(value.cardTypes.length > 0 ? { cardTypes: value.cardTypes } : {}),
      });
      if (result.ok) {
        onSaved();
        return;
      }
      if (result.error === 'invalid-fields') {
        setErrors(fieldErrors(result.errors, t('entries.missing')));
        return;
      }
      setEntry('not-found');
    });

  const suspend = (suspended: boolean) =>
    run(async () => {
      const result = await services.setEntrySuspended({ entryId, suspended });
      if (!result.ok) {
        setEntry('not-found');
        return;
      }
      setEntry((current) => (typeof current === 'object' ? { ...current, suspended } : current));
      onSuspendedChange(suspended);
    });

  const remove = () =>
    run(async () => {
      const result = await services.deleteEntry({ entryId });
      setConfirmDelete(false);
      if (result.ok) onDeleted();
      else setEntry('not-found');
    });

  if (failed && !entry) return <p role="alert">{t('entries.loadFailed')}</p>;
  if (entry === 'not-found') return <p role="alert">{t('entries.notFound')}</p>;
  if (!entry || !value) return null;
  const entryType = languageModule.entryTypes.find((type) => type.id === entry.entryType);

  return (
    <>
      {entryType && <p className={styles.type}>{label(entryType.label)}</p>}
      {failed && <p role="alert">{t('entries.saveFailed')}</p>}
      <EntryForm
        cardTypes={languageModule.cardTypes}
        cardTypeHint={t('entries.cardTypes.editHint')}
        entryTypes={languageModule.entryTypes}
        value={value}
        onChange={setValue}
        onSubmit={() => {
          void save();
        }}
        categoryGroups={categoryGroups}
        onCreateCategory={categoryCreation.create}
        categoryError={categoryCreation.error}
        duplicates={duplicates}
        errors={errors}
        submitLabel={t('entries.save')}
        allowTypeChange={false}
        targetLanguage={languageModule.language}
        busy={busy}
      />
      <div className={styles.more}>
        <Checkbox
          label={t('entries.edit.suspend')}
          hint={t('entries.edit.suspendHint')}
          checked={entry.suspended}
          disabled={busy}
          onChange={(suspended) => {
            void suspend(suspended);
          }}
        />
        <Button
          onClick={() => {
            setConfirmDelete(true);
          }}
          disabled={busy}
        >
          {t('entries.edit.delete')}
        </Button>
      </div>
      <Dialog
        open={confirmDelete}
        title={t('entries.edit.confirmHeading')}
        onClose={() => {
          setConfirmDelete(false);
        }}
      >
        <p>{t('entries.edit.confirmText')}</p>
        <div className={styles.actions}>
          <Button
            onClick={() => {
              setConfirmDelete(false);
            }}
          >
            {t('entries.edit.cancel')}
          </Button>
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => {
              void remove();
            }}
          >
            {t('entries.edit.confirmDelete')}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
