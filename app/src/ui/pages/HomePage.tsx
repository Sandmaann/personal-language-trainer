import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export function HomePage() {
  const { t } = useTranslation();
  return (
    <>
      <h1>{t('home.heading')}</h1>
      <p>{t('home.intro')}</p>
      <p>
        <Link to="/learn">{t('learn.start')}</Link>
      </p>
      <p>
        <Link to="/entries/new">{t('entries.add')}</Link>
      </p>
    </>
  );
}
