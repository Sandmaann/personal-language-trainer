import { useTranslation } from 'react-i18next';
import { NavLink, Outlet } from 'react-router';
import styles from './Layout.module.css';
import { UpdateNotice } from './pwa/UpdateNotice';

export function Layout() {
  const { t } = useTranslation();
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.inner}>
          <p className={styles.brand}>
            {/* Decorative mark; the app name next to it carries the meaning. */}
            <span lang="ja" aria-hidden="true" className={styles.mark}>
              {t('app.mark')}
            </span>
            <span>{t('app.title')}</span>
          </p>
          <nav aria-label={t('nav.label')}>
            <ul role="list" className={styles.navList}>
              <li>
                <NavLink to="/" end className={styles.navLink ?? ''}>
                  {t('nav.home')}
                </NavLink>
              </li>
              <li>
                <NavLink to="/settings" className={styles.navLink ?? ''}>
                  {t('nav.settings')}
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
      <UpdateNotice />
    </div>
  );
}
