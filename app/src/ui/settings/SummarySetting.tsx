import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  hardCountsAsKnown,
  showsSummaryPart,
  SUMMARY_PARTS,
  type SettingsValues,
  type SummaryPart,
} from '../../domain/settings';
import { Checkbox } from '../components/Checkbox';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

/** What the summary after a study session shows, and whether Hard counts as known. */
export function SummarySetting() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const [saveFailed, setSaveFailed] = useState(false);
  const values = settings.status === 'ready' ? settings.value : undefined;

  const save = (change: Partial<SettingsValues>) => {
    updateSettings(change).then(
      () => {
        setSaveFailed(false);
      },
      () => {
        setSaveFailed(true);
      },
    );
  };
  const togglePart = (current: SettingsValues, part: SummaryPart, shown: boolean) => {
    const hidden = (current.hiddenSummaryParts ?? []).filter((other) => other !== part);
    save({ hiddenSummaryParts: shown ? hidden : [...hidden, part] });
  };

  return (
    <section aria-labelledby="settings-summary">
      <h2 id="settings-summary">{t('settings.summary.heading')}</h2>
      <Checkbox
        label={t('settings.summary.hardCountsAsKnown')}
        hint={t('settings.summary.hardCountsAsKnownHint')}
        checked={values ? hardCountsAsKnown(values) : undefined}
        onChange={(checked) => {
          save({ hardCountsAsKnown: checked });
        }}
      />
      {SUMMARY_PARTS.map((part) => (
        <Checkbox
          key={part}
          label={t(`settings.summary.parts.${part}`)}
          checked={values ? showsSummaryPart(values, part) : undefined}
          onChange={(checked) => {
            if (values) togglePart(values, part, checked);
          }}
        />
      ))}
      {saveFailed && <p role="alert">{t('settings.saveFailed')}</p>}
    </section>
  );
}
