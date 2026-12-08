import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

/** Plain-language summary of what stays local and what may be sent when (SPEC §3). */
export function PrivacyPage() {
  const { t } = useTranslation();
  return (
    <>
      <p>
        <Link to="/settings">{t('settings.back')}</Link>
      </p>
      <h1>{t('privacy.heading')}</h1>

      <section aria-labelledby="privacy-local">
        <h2 id="privacy-local">{t('privacy.local.heading')}</h2>
        <p>{t('privacy.local.text')}</p>
        <p>{t('privacy.local.delete')}</p>
      </section>

      <section aria-labelledby="privacy-sent">
        <h2 id="privacy-sent">{t('privacy.sent.heading')}</h2>
        <p>{t('privacy.sent.now')}</p>
        <p>{t('privacy.sent.ai')}</p>
        <p>{t('privacy.sent.sync')}</p>
      </section>

      <section aria-labelledby="privacy-tracking">
        <h2 id="privacy-tracking">{t('privacy.tracking.heading')}</h2>
        <p>{t('privacy.tracking.text')}</p>
      </section>

      {/* Future opt-in consents go here, each off by default (SPEC §3.2). */}
      <section aria-labelledby="privacy-consents">
        <h2 id="privacy-consents">{t('privacy.consents.heading')}</h2>
        <p>{t('privacy.consents.none')}</p>
      </section>
    </>
  );
}
