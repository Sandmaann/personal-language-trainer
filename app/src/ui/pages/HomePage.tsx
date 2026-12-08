import { useTranslation } from 'react-i18next';

export function HomePage() {
  const { t } = useTranslation();
  return (
    <>
      <h1>{t('home.heading')}</h1>
      <p>{t('home.intro')}</p>
    </>
  );
}
