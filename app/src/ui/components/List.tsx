import type { ReactNode } from 'react';
import styles from './List.module.css';

/**
 * Unstyled list. Safari drops list semantics once bullets are removed via CSS; the explicit
 * role keeps them for screen readers.
 */
export function List({ children }: { children: ReactNode }) {
  return (
    <ul role="list" className={styles.list}>
      {children}
    </ul>
  );
}

export function ListItem({ children }: { children: ReactNode }) {
  return <li className={styles.item}>{children}</li>;
}
