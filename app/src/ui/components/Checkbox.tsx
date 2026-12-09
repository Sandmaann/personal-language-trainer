import { useId } from 'react';
import styles from './Checkbox.module.css';

export interface CheckboxProps {
  label: string;
  /** `undefined` while the current value is still loading: shown unchecked and disabled. */
  checked: boolean | undefined;
  onChange: (checked: boolean) => void;
  hint?: string | undefined;
  /** Language of the label, e.g. for Japanese category names. */
  lang?: string | undefined;
  disabled?: boolean | undefined;
}

/** A native checkbox with its label; the whole row is the touch target. */
export function Checkbox({ label, checked, onChange, hint, lang, disabled }: CheckboxProps) {
  const hintId = useId();
  return (
    <div className={styles.field}>
      <label className={styles.option}>
        <input
          type="checkbox"
          checked={checked ?? false}
          disabled={disabled === true || checked === undefined}
          aria-describedby={hint ? hintId : undefined}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
        />
        <span lang={lang}>{label}</span>
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
