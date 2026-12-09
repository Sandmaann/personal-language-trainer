import { useId, type ComponentPropsWithoutRef } from 'react';
import styles from './TextField.module.css';

export interface TextFieldProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'id' | 'className' | 'aria-describedby' | 'aria-invalid'
> {
  label: string;
  hint?: string | undefined;
  /** Shown below the field and announced with it; marks the field as invalid. */
  error?: string | undefined;
}

export function TextField({ label, hint, error, type = 'text', ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      <input
        {...props}
        id={id}
        type={type}
        className={styles.input}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : undefined}
      />
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
