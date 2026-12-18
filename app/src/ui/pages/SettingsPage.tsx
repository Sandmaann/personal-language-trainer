import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { List, ListItem } from '../components/List';
import { LanguageSetting } from '../settings/LanguageSetting';
import { NewCardsSetting } from '../settings/NewCardsSetting';
import { RecentCategoriesSetting } from '../settings/RecentCategoriesSetting';
import { SummarySetting } from '../settings/SummarySetting';
import { ThemeSetting } from '../settings/ThemeSetting';

export function SettingsPage() {
  const { t } = useTranslation();
  return (
    <>
      <h1>{t('settings.heading')}</h1>
      <LanguageSetting />
      <ThemeSetting />
      <NewCardsSetting />
      <SummarySetting />
      <RecentCategoriesSetting />
      <section aria-labelledby="settings-categories">
        <h2 id="settings-categories">{t('categories.heading')}</h2>
        <p>
          <Link to="/settings/categories">{t('categories.link')}</Link>
        </p>
      </section>
      <section aria-labelledby="settings-card-types">
        <h2 id="settings-card-types">{t('cardTypeSettings.heading')}</h2>
        <p>
          <Link to="/settings/card-types">{t('cardTypeSettings.link')}</Link>
        </p>
      </section>
      <section aria-labelledby="settings-keyboard">
        <h2 id="settings-keyboard">{t('settings.keyboard.heading')}</h2>
        <p>
          <Link to="/settings/keyboard">{t('settings.keyboard.link')}</Link>
        </p>
      </section>
      <section aria-labelledby="settings-about">
        <h2 id="settings-about">{t('settings.about.heading')}</h2>
        <List>
          <ListItem>
            <Link to="/settings/privacy">{t('settings.about.privacy')}</Link>
          </ListItem>
          <ListItem>
            <Link to="/settings/licenses">{t('settings.about.licenses')}</Link>
          </ListItem>
        </List>
      </section>
    </>
  );
}
