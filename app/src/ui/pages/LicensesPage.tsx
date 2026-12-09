import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { List, ListItem } from '../components/List';
import {
  APP_LICENSE_FILE,
  CODE_CREDITS,
  FONT_CREDITS,
  SOURCE_CODE_URL,
  THIRD_PARTY_LICENSES_FILE,
} from '../licenses/credits';

/** Files in public/ live under the base path (e.g. GitHub Pages), outside the router. */
const shipped = (file: string) => `${import.meta.env.BASE_URL}${file}`;

export function LicensesPage() {
  const { t } = useTranslation();
  return (
    <>
      <p>
        <Link to="/settings">{t('settings.back')}</Link>
      </p>
      <h1>{t('licenses.heading')}</h1>

      <section aria-labelledby="licenses-app">
        <h2 id="licenses-app">{t('licenses.app.heading')}</h2>
        <p>{t('licenses.app.text')}</p>
        <List>
          <ListItem>
            <a href={SOURCE_CODE_URL} target="_blank" rel="noreferrer">
              {t('licenses.app.source')}
            </a>
          </ListItem>
          <ListItem>
            <a href={shipped(APP_LICENSE_FILE)}>{t('licenses.app.licenseText')}</a>
          </ListItem>
        </List>
      </section>

      <section aria-labelledby="licenses-fonts">
        <h2 id="licenses-fonts">{t('licenses.fonts.heading')}</h2>
        <List>
          {FONT_CREDITS.map((font) => (
            <ListItem key={font.name}>
              <strong>{font.name}</strong> ({t(`licenses.fonts.usage.${font.usage}`)})<br />
              {font.copyright}
              <br />
              <a href={shipped(font.licenseFile)}>{font.license}</a>
            </ListItem>
          ))}
        </List>
      </section>

      <section aria-labelledby="licenses-code">
        <h2 id="licenses-code">{t('licenses.code.heading')}</h2>
        <p>{t('licenses.code.text')}</p>
        <List>
          {CODE_CREDITS.map((credit) => (
            <ListItem key={credit.name}>
              <strong>{credit.name}</strong> ({t(`licenses.code.usage.${credit.usage}`)})<br />
              {credit.copyright}
              <br />
              <a href={shipped(credit.licenseFile)}>{credit.license}</a>
            </ListItem>
          ))}
        </List>
      </section>

      <section aria-labelledby="licenses-libraries">
        <h2 id="licenses-libraries">{t('licenses.libraries.heading')}</h2>
        <p>{t('licenses.libraries.text')}</p>
        <p>
          <a href={shipped(THIRD_PARTY_LICENSES_FILE)}>{t('licenses.libraries.link')}</a>
        </p>
      </section>
    </>
  );
}
