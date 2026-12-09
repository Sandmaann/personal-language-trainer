import type { ComponentPropsWithoutRef } from 'react';
import styles from './Button.module.css';

export interface ButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'className'> {
  variant?: 'primary' | 'secondary';
}

/** Defaults to `type="button"`, so a button inside a form never submits by accident. */
export function Button({ variant = 'secondary', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={[styles.button, styles[variant]].join(' ')} />;
}
