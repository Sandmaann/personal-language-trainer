import { useTranslation } from 'react-i18next';
import { LanguageSetting } from '../settings/LanguageSetting';
import { ThemeSetting } from '../settings/ThemeSetting';

export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <>
      <h1>{t('settings.heading')}</h1>
      <LanguageSetting />
      <ThemeSetting />
    </>
  );
}
