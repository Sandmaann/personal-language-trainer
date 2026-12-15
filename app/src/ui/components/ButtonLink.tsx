import { Link, type LinkProps } from 'react-router';
import styles from './Button.module.css';

export interface ButtonLinkProps extends Omit<LinkProps, 'className'> {
  variant?: 'primary' | 'secondary';
  size?: 'normal' | 'large';
}

/** A navigation link that looks like a button; use it when the action only opens a page. */
export function ButtonLink({ variant = 'secondary', size = 'normal', ...props }: ButtonLinkProps) {
  const classes = [styles.button, styles[variant], size === 'large' ? styles.large : ''];
  return <Link {...props} className={classes.filter(Boolean).join(' ')} />;
}
