import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';

export function Layout() {
  const { t } = useTranslation();
  return (
    <>
      <header>
        <nav aria-label={t('nav.label')}>
          <ul>
            <li>
              <NavLink to="/" end>
                {t('nav.home')}
              </NavLink>
            </li>
            <li>
              <NavLink to="/settings">{t('nav.settings')}</NavLink>
            </li>
          </ul>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
