import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryProgressView } from '../../application/entries/get-entry-progress';
import styles from './EntryProgress.module.css';

type ProgressValues = Omit<EntryProgressView, 'cards'>;

interface EntryProgressProps {
  progress: EntryProgressView;
  /** Label of a card type from the language module, in the UI language. */
  cardTypeLabel: (cardType: string) => string;
}

/** Progress of one entry; details per direction only on request (SPEC §6). Renders only. */
export function EntryProgress({ progress, cardTypeLabel }: EntryProgressProps) {
  const { t } = useTranslation();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={styles.progress}>
      <h2 id={headingId}>{t('entries.progress.heading')}</h2>
      <ProgressList values={progress} />
      {progress.cards.length > 1 && (
        <details className={styles.details}>
          <summary>{t('entries.progress.perDirection')}</summary>
          {progress.cards.map((card) => {
            const label = cardTypeLabel(card.cardType);
            return (
              <div key={card.cardId} className={styles.direction}>
                <h3>{card.suspended ? t('entries.progress.paused', { label }) : label}</h3>
                <ProgressList values={card} />
              </div>
            );
          })}
        </details>
      )}
    </section>
  );
}

function ProgressList({ values }: { values: ProgressValues }) {
  const { t, i18n } = useTranslation();
  const rows = [
    {
      key: 'status',
      label: t('entries.progress.status'),
      value: t(`entries.progress.statusValue.${values.status}`),
    },
    { key: 'reviews', label: t('entries.progress.reviews'), value: String(values.reviews) },
  ];
  if (values.successRate !== null) {
    rows.push({
      key: 'known',
      label: t('entries.progress.known'),
      value: t('entries.progress.knownValue', { percent: Math.round(values.successRate * 100) }),
    });
  }
  if (values.nextDue !== null) {
    rows.push({
      key: 'next',
      label: t('entries.progress.nextReview'),
      value: values.dueToday
        ? t('entries.progress.today')
        : new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
            new Date(values.nextDue),
          ),
    });
  }

  return (
    <dl className={styles.values}>
      {rows.map((row) => (
        <div key={row.key} className={styles.value}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
