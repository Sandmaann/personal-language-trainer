import { useTranslation } from 'react-i18next';
import type { CardType } from '../../domain/language-module';
import { Checkbox } from '../components/Checkbox';
import { useModuleLabel } from '../module-label';
import styles from './CardTypeChoice.module.css';

export interface CardTypeChoiceProps {
  /** Card types of the entry's type, in module order. */
  cardTypes: readonly CardType[];
  selectedIds: readonly string[];
  /** The new selection, in module order. */
  onChange: (selectedIds: string[]) => void;
  /** Explains what a change does, e.g. for an existing entry. */
  hint?: string | undefined;
  /** Defaults to "Practice directions". */
  legend?: string | undefined;
  /** Language of the legend, e.g. for a Japanese category name. */
  legendLang?: string | undefined;
}

/**
 * Practice directions of one entry (SPEC §6). Hidden when the entry type has only one; the last
 * chosen direction cannot be removed, because an entry needs at least one card.
 */
export function CardTypeChoice({
  cardTypes,
  selectedIds,
  onChange,
  hint,
  legend,
  legendLang,
}: CardTypeChoiceProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  if (cardTypes.length < 2) return null;

  const selected = cardTypes.filter((type) => selectedIds.includes(type.id));
  const toggle = (id: string, checked: boolean) => {
    onChange(
      cardTypes
        .filter((type) => (type.id === id ? checked : selectedIds.includes(type.id)))
        .map((type) => type.id),
    );
  };

  return (
    <fieldset className={styles.choice}>
      <legend className={styles.legend} lang={legendLang}>
        {legend ?? t('entries.cardTypes.legend')}
      </legend>
      {hint && <p className={styles.hint}>{hint}</p>}
      <div className={styles.options}>
        {cardTypes.map((type) => {
          const checked = selectedIds.includes(type.id);
          const last = checked && selected.length === 1;
          return (
            <Checkbox
              key={type.id}
              label={label(type.label)}
              checked={checked}
              disabled={last}
              hint={last ? t('entries.cardTypes.lastOne') : undefined}
              onChange={(next) => {
                toggle(type.id, next);
              }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
