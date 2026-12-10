import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { preselectsRecentCategories } from '../../domain/settings';
import { Checkbox } from '../components/Checkbox';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

export function RecentCategoriesSetting() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const [saveFailed, setSaveFailed] = useState(false);

  return (
    <section aria-labelledby="settings-entries">
      <h2 id="settings-entries">{t('settings.entries.heading')}</h2>
      <Checkbox
        label={t('settings.entries.preselectRecentCategories')}
        hint={t('settings.entries.preselectRecentCategoriesHint')}
        checked={
          settings.status === 'ready' ? preselectsRecentCategories(settings.value) : undefined
        }
        onChange={(preselectRecentCategories) => {
          updateSettings({ preselectRecentCategories }).then(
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
