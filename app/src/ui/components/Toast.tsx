import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import styles from './Toast.module.css';

export interface ToastProps {
  onClose: () => void;
  children: ReactNode;
}

/**
 * Short notice at the bottom of the screen, announced to screen readers. It does not hide on a
 * timer, so a link inside stays reachable; the parent removes it (close button or next action).
 */
export function Toast({ onClose, children }: ToastProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.toast} role="status">
      <div className={styles.content}>{children}</div>
      <Button onClick={onClose}>{t('dialog.close')}</Button>
    </div>
  );
}
