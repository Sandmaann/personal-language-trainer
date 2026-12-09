import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SettingsValues } from '../../domain/settings';
import { RadioGroup } from '../components/RadioGroup';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

type ThemeSettingValue = SettingsValues['theme'];

const OPTIONS = [
  { value: 'system', labelKey: 'settings.theme.system' },
  { value: 'light', labelKey: 'settings.theme.light' },
  { value: 'dark', labelKey: 'settings.theme.dark' },
] as const satisfies readonly { value: ThemeSettingValue; labelKey: string }[];

export function ThemeSetting() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const current = settings.status === 'ready' ? settings.value.theme : undefined;
  const [saveFailed, setSaveFailed] = useState(false);

  const choose = (theme: ThemeSettingValue) => {
    updateSettings({ theme }).then(
      () => {
        setSaveFailed(false);
      },
      () => {
        setSaveFailed(true);
      },
    );
  };

  return (
    <>
      <RadioGroup
        name="theme"
        legend={t('settings.theme.legend')}
        options={OPTIONS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
        value={current}
        onChange={choose}
      />
      {saveFailed && <p role="alert">{t('settings.saveFailed')}</p>}
    </>
  );
}
