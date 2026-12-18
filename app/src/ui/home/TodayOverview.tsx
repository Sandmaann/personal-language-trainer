import { useTranslation } from 'react-i18next';
import type { GetTodayOverviewOutput } from '../../application/session/get-today-overview';
import { ButtonLink } from '../components/ButtonLink';
import { waitMinutes } from '../session/wait-minutes';
import styles from './TodayOverview.module.css';

/** Today's numbers and the way into a session; renders only, the page loads the data. */
export function TodayOverview({ overview }: { overview: GetTodayOverviewOutput }) {
  const { t } = useTranslation();
  const counts = [
    { key: 'due', label: t('home.due'), value: overview.due },
    { key: 'new', label: t('home.new'), value: overview.new },
    { key: 'done', label: t('home.done'), value: overview.done },
  ];
  const canStart = overview.due + overview.new > 0;

  return (
    <>
      <dl className={styles.counts}>
        {counts.map((count) => (
          <div key={count.key} className={styles.count}>
            <dt>{count.label}</dt>
            <dd>{count.value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.start}>
        {overview.waitMs !== undefined && (
          <p>{t('learn.waiting', { count: waitMinutes(overview.waitMs) })}</p>
        )}
        {canStart ? (
          <ButtonLink to="/learn" variant="primary" size="large">
            {t('learn.start')}
          </ButtonLink>
        ) : (
          <p>{t('home.allDone')}</p>
        )}
      </div>
    </>
  );
}
