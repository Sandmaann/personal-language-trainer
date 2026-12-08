import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SettingsValues } from '../../domain/settings';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

type UiLanguageSetting = SettingsValues['uiLanguage'];

const OPTIONS = [
  { value: 'system', labelKey: 'settings.language.system', lang: undefined },
  // Endonyms carry their own lang, so screen readers pronounce them correctly.
  { value: 'de', labelKey: 'settings.language.de', lang: 'de' },
  { value: 'en', labelKey: 'settings.language.en', lang: 'en' },
] as const satisfies readonly {
  value: UiLanguageSetting;
  labelKey: string;
  lang: string | undefined;
}[];

export function LanguageSetting() {
  const { t } = useTranslation();
  const { watchSettings, updateSettings } = useServices();
  const settings = useWatch(watchSettings);
  const current = settings.status === 'ready' ? settings.value.uiLanguage : undefined;
  const [saveFailed, setSaveFailed] = useState(false);

  const choose = (uiLanguage: UiLanguageSetting) => {
    updateSettings({ uiLanguage }).then(
      () => {
        setSaveFailed(false);
      },
      () => {
        setSaveFailed(true);
      },
    );
  };

  return (
    <fieldset>
      <legend>{t('settings.language.legend')}</legend>
      {OPTIONS.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name="uiLanguage"
            value={option.value}
            checked={current === option.value}
            onChange={() => {
              choose(option.value);
            }}
          />
          <span lang={option.lang}>{t(option.labelKey)}</span>
        </label>
      ))}
      {saveFailed && <p role="alert">{t('settings.saveFailed')}</p>}
    </fieldset>
  );
}
