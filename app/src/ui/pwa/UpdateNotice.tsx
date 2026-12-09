import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/Button';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';
import styles from './UpdateNotice.module.css';

/**
 * Calm notice for a new app version. Nothing reloads on its own: data stays in IndexedDB and
 * the learner picks the moment. "Later" hides the notice until the next start.
 */
export function UpdateNotice() {
  const { t } = useTranslation();
  const { watchAppUpdate, applyAppUpdate } = useServices();
  const update = useWatch(watchAppUpdate);
  const [dismissed, setDismissed] = useState(false);
  const [applying, setApplying] = useState(false);

  const ready = update.status === 'ready' && update.value;
  if (!ready || dismissed) {
    return null;
  }

  const apply = () => {
    setApplying(true);
    applyAppUpdate().catch(() => {
      setApplying(false);
    });
  };

  return (
    <div role="status" className={styles.notice}>
      <p className={styles.text}>{t('update.ready')}</p>
      <div className={styles.actions}>
        <Button
          onClick={() => {
            setDismissed(true);
          }}
        >
          {t('update.later')}
        </Button>
        <Button variant="primary" onClick={apply} disabled={applying}>
          {t('update.apply')}
        </Button>
      </div>
    </div>
  );
}
