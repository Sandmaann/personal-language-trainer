import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CATEGORY_TEXT_MAX_LENGTH } from '../../domain/category';
import { Button } from '../components/Button';
import { Checkbox } from '../components/Checkbox';
import { TextField } from '../components/TextField';
import type { CategoryGroup, CategoryOption } from './category-options';
import styles from './CategoryPicker.module.css';

export interface CategoryPickerProps {
  groups: readonly CategoryGroup[];
  selectedIds: readonly string[];
  onToggle: (categoryId: string, checked: boolean) => void;
  /** Creates or finds the category and selects it; resolves `false` if it failed. */
  onCreate: (text: string) => Promise<boolean>;
  /** Why the last creation failed, already translated. */
  error: string | undefined;
}

/**
 * Categories as checkboxes with a search field. Typing filters them; a text without an exact
 * match can be added as `Group: value` or `value`. Renders and emits only.
 */
export function CategoryPicker({
  groups,
  selectedIds,
  onToggle,
  onCreate,
  error,
}: CategoryPickerProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase();
  const offered = (option: CategoryOption) =>
    (!option.hidden || selectedIds.includes(option.id)) &&
    option.fullLabel.toLocaleLowerCase().includes(search);
  const visible = groups
    .map((group) => ({ ...group, options: group.options.filter(offered) }))
    .filter((group) => group.options.length > 0);
  const exact = groups.some((group) =>
    group.options.some(
      (option) => offered(option) && option.fullLabel.toLocaleLowerCase() === search,
    ),
  );

  const create = () => {
    if (search === '') return;
    void onCreate(query).then((created) => {
      if (created) setQuery('');
    });
  };

  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{t('entries.categories')}</legend>
      <TextField
        type="search"
        label={t('entries.categoryPicker.search')}
        hint={t('entries.categoryPicker.hint')}
        error={error}
        value={query}
        maxLength={CATEGORY_TEXT_MAX_LENGTH}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          // Enter adds the typed category instead of saving the whole entry. While an input
          // method composes (kana to kanji), Enter only confirms the conversion.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          // Safari ends the composition before that Enter and marks it only with keyCode 229.
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- no replacement exists
          if (event.keyCode === 229) return;
          event.preventDefault();
          create();
        }}
      />
      {search !== '' && !exact && (
        <p>
          <Button onClick={create}>
            {t('entries.categoryPicker.create', { text: query.trim() })}
          </Button>
        </p>
      )}
      {search !== '' && visible.length === 0 && (
        <p className={styles.none}>{t('entries.categoryPicker.none')}</p>
      )}
      {visible.map((group) => (
        <div key={group.label ?? ''} className={styles.group}>
          {group.label && (
            <p className={styles.groupLabel} lang={group.lang}>
              {group.label}
            </p>
          )}
          <div className={styles.options}>
            {group.options.map((option) => (
              <Checkbox
                key={option.id}
                label={option.label}
                lang={option.lang}
                checked={selectedIds.includes(option.id)}
                onChange={(checked) => {
                  onToggle(option.id, checked);
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
