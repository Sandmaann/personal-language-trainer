import { useId } from 'react';
import styles from './TextField.module.css';

export interface SelectOption {
  value: string;
  label: string;
  /** Language of the label, e.g. for Japanese category names. */
  lang?: string | undefined;
}

export interface SelectProps {
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  /** Shown first with an empty value, e.g. "Choose a category". */
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
}

/** A native select with its label; looks like a text field. */
export function Select({ label, options, value, onChange, placeholder, disabled }: SelectProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={styles.input}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} lang={option.lang}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
