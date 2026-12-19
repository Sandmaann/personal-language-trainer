import { useEffect, useRef, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { MAX_FIELD_LENGTH } from '../../domain/entry';
import { cardTypesForEntryType, type CardType, type EntryType } from '../../domain/language-module';
import { Button } from '../components/Button';
import { FuriganaText } from '../components/FuriganaText';
import { RadioGroup } from '../components/RadioGroup';
import { TextField } from '../components/TextField';
import { useModuleLabel } from '../module-label';
import { CardTypeChoice } from './CardTypeChoice';
import type { CategoryGroup } from './category-options';
import { CategoryPicker } from './CategoryPicker';
import styles from './EntryForm.module.css';

export interface EntryFormValue {
  entryType: string;
  fields: Record<string, string>;
  categoryIds: string[];
  /** Card types of the entry type that get (or keep) an active card. */
  cardTypes: string[];
}

export interface DuplicateHint {
  entryId: string;
  level: 'strong' | 'light';
  /** Main field of the existing entry, so the learner recognises it. */
  text: string;
}

export interface EntryFormProps {
  entryTypes: readonly EntryType[];
  /** All card types of the language module; the form shows those of the chosen entry type. */
  cardTypes: readonly CardType[];
  /** Explains what changing the directions does, e.g. for an existing entry. */
  cardTypeHint?: string | undefined;
  value: EntryFormValue;
  onChange: (value: EntryFormValue) => void;
  onSubmit: () => void;
  categoryGroups: readonly CategoryGroup[];
  /** Creates or finds a category from `Group: value` and selects it; `false` if it failed. */
  onCreateCategory: (text: string) => Promise<boolean>;
  /** Why the last category could not be added, already translated. */
  categoryError: string | undefined;
  duplicates: readonly DuplicateHint[];
  /** Messages per field ID for missing required fields; shown while the field is empty. */
  errors: Readonly<Record<string, string>>;
  submitLabel: string;
  /** The entry type cannot change once an entry exists (#14). */
  allowTypeChange: boolean;
  /** Language tag of target-language fields, e.g. `ja`. */
  targetLanguage: string;
  busy?: boolean;
}

/**
 * Fields of one entry type from the language module, a furigana preview, categories and
 * duplicate hints. Renders and emits only; the page loads and saves (CLAUDE.md).
 */
export function EntryForm({
  entryTypes,
  cardTypes,
  cardTypeHint,
  value,
  onChange,
  onSubmit,
  categoryGroups,
  onCreateCategory,
  categoryError,
  duplicates,
  errors,
  submitLabel,
  allowTypeChange,
  targetLanguage,
  busy = false,
}: EntryFormProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const entryType = entryTypes.find((type) => type.id === value.entryType);
  const formRef = useRef<HTMLFormElement>(null);
  const strong = duplicates.filter((duplicate) => duplicate.level === 'strong');
  // A message goes away as soon as its field is filled; the next save checks again.
  const errorFor = (fieldId: string) =>
    (value.fields[fieldId] ?? '').trim() === '' ? errors[fieldId] : undefined;
  const missingLabels = (entryType?.fields ?? [])
    .filter((field) => errorFor(field.id) !== undefined)
    .map((field) => label(field.label));

  // After a failed save the first field to fix gets the focus, so nobody has to search for it.
  useEffect(() => {
    if (Object.keys(errors).length === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  const light = duplicates.filter((duplicate) => duplicate.level === 'light');

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    onSubmit();
  };
  const setField = (field: string, text: string) => {
    onChange({ ...value, fields: { ...value.fields, [field]: text } });
  };
  const toggleCategory = (id: string, checked: boolean) => {
    const others = value.categoryIds.filter((categoryId) => categoryId !== id);
    onChange({ ...value, categoryIds: checked ? [...others, id] : others });
  };

  return (
    <form ref={formRef} className={styles.form} onSubmit={submit} noValidate>
      {allowTypeChange && (
        <RadioGroup
          name="entry-type"
          legend={t('entries.type')}
          options={entryTypes.map((type) => ({ value: type.id, label: label(type.label) }))}
          value={value.entryType}
          onChange={(entryTypeId) => {
            onChange({ ...value, entryType: entryTypeId, fields: {} });
          }}
        />
      )}

      {entryType?.fields.map((field) => {
        const text = value.fields[field.id] ?? '';
        return (
          <div key={field.id}>
            <TextField
              label={
                field.required
                  ? t('entries.required', { label: label(field.label) })
                  : label(field.label)
              }
              hint={field.furigana ? t('entries.furiganaHint') : undefined}
              error={errorFor(field.id)}
              value={text}
              maxLength={MAX_FIELD_LENGTH}
              lang={field.language === 'target' ? targetLanguage : undefined}
              onChange={(event) => {
                setField(field.id, event.target.value);
              }}
            />
            {field.furigana && text.trim() !== '' && (
              <div className={styles.preview} role="group" aria-label={t('entries.preview')}>
                <FuriganaText text={text} showFurigana />
              </div>
            )}
          </div>
        );
      })}

      <CategoryPicker
        groups={categoryGroups}
        selectedIds={value.categoryIds}
        onToggle={toggleCategory}
        onCreate={onCreateCategory}
        error={categoryError}
      />

      <CardTypeChoice
        cardTypes={cardTypesForEntryType({ cardTypes }, value.entryType)}
        selectedIds={value.cardTypes}
        onChange={(selected) => {
          onChange({ ...value, cardTypes: selected });
        }}
        hint={cardTypeHint}
      />

      {strong.length > 0 && (
        <div className={styles.strong} role="alert">
          <p>{t('entries.duplicate.strong')}</p>
          <DuplicateLinks duplicates={strong} />
        </div>
      )}
      {light.length > 0 && (
        <div className={styles.light} role="status">
          <p>{t('entries.duplicate.light')}</p>
          <DuplicateLinks duplicates={light} />
        </div>
      )}

      {missingLabels.length > 0 && (
        <p className={styles.notSaved} role="alert">
          {t('entries.notSaved', { fields: missingLabels.join(', ') })}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={busy || !entryType}>
        {strong.length > 0 ? t('entries.saveAnyway') : submitLabel}
      </Button>
    </form>
  );
}

function DuplicateLinks({ duplicates }: { duplicates: readonly DuplicateHint[] }) {
  return (
    <ul className={styles.links}>
      {duplicates.map((duplicate) => (
        <li key={duplicate.entryId}>
          <Link to={`/entries/${duplicate.entryId}`}>
            <FuriganaText text={duplicate.text} showFurigana />
          </Link>
        </li>
      ))}
    </ul>
  );
}
