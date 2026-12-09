import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_NEW_CARDS_PER_DAY } from '../../domain/session-queue';
import { newCardsPerDay } from '../../domain/settings';
import { TextField } from '../components/TextField';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

/** Saves on every valid change; an invalid number stays in the field with a hint. */
export function NewCardsSetting() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const saved = settings.status === 'ready' ? newCardsPerDay(settings.value) : undefined;
  const [text, setText] = useState<string | undefined>(undefined);
  const [saveFailed, setSaveFailed] = useState(false);

  // Until the learner types, the field shows the saved number.
  const shown = text ?? (saved === undefined ? undefined : String(saved));
  const value = shown ?? '';
  const parsed = /^\d+$/u.test(value) ? Number(value) : Number.NaN;
  const valid = parsed >= 0 && parsed <= MAX_NEW_CARDS_PER_DAY;

  return (
    <section aria-labelledby="settings-learning">
      <h2 id="settings-learning">{t('settings.learning.heading')}</h2>
      <TextField
        label={t('settings.learning.newCardsPerDay')}
        hint={t('settings.learning.newCardsPerDayHint', { max: MAX_NEW_CARDS_PER_DAY })}
        error={
          text !== undefined && !valid
            ? t('settings.learning.newCardsInvalid', { max: MAX_NEW_CARDS_PER_DAY })
            : undefined
        }
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_NEW_CARDS_PER_DAY}
        disabled={shown === undefined}
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const number = /^\d+$/u.test(next) ? Number(next) : Number.NaN;
          if (!(number >= 0 && number <= MAX_NEW_CARDS_PER_DAY)) return;
          updateSettings({ newCardsPerDay: number }).then(
            () => {
              setSaveFailed(false);
            },
            () => {
              setSaveFailed(true);
            },
          );
        }}
      />
      {saveFailed && <p role="alert">{t('settings.saveFailed')}</p>}
    </section>
  );
}
