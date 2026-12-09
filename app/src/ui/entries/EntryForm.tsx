import type { SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { MAX_FIELD_LENGTH } from '../../domain/entry';
import type { EntryType } from '../../domain/language-module';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { FuriganaText } from '../components/FuriganaText';
import { RadioGroup } from '../components/RadioGroup';
import { TextField } from '../components/TextField';
import { useModuleLabel } from '../module-label';
import type { CategoryGroup } from './category-options';
import styles from './EntryForm.module.css';

export interface EntryFormValue {
  entryType: string;
  fields: Record<string, string>;
  categoryIds: string[];
}

export interface DuplicateHint {
  entryId: string;
  level: 'strong' | 'light';
  /** Main field of the existing entry, so the learner recognises it. */
  text: string;
}

export interface EntryFormProps {
  entryTypes: readonly EntryType[];
  value: EntryFormValue;
  onChange: (value: EntryFormValue) => void;
  onSubmit: () => void;
  categoryGroups: readonly CategoryGroup[];
  duplicates: readonly DuplicateHint[];
  /** Messages per field ID, e.g. for a missing required field. */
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
  value,
  onChange,
  onSubmit,
  categoryGroups,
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
  const strong = duplicates.filter((duplicate) => duplicate.level === 'strong');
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
    <form className={styles.form} onSubmit={submit} noValidate>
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
              error={errors[field.id]}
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

      {categoryGroups.length > 0 && (
        <fieldset className={styles.categories}>
          <legend className={styles.legend}>{t('entries.categories')}</legend>
          {categoryGroups.map((group) => (
            <div key={group.label ?? ''} className={styles.group}>
              {group.label && <p className={styles.groupLabel}>{group.label}</p>}
              <div className={styles.options}>
                {group.options.map((option) => (
                  <Checkbox
                    key={option.id}
                    label={option.label}
                    checked={value.categoryIds.includes(option.id)}
                    onChange={(checked) => {
                      toggleCategory(option.id, checked);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      )}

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
