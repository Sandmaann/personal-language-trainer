import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveUiLanguage } from '../../domain/ui-language';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';

interface LanguageSyncProps {
  children: ReactNode;
  /** Browser languages for the `system` setting; injectable for tests. */
  preferredLanguages?: readonly string[];
}

/**
 * Applies the language from the settings to i18next, `<html lang>` and the document title.
 * Children render only once the active language matches, so the app never shows a flash
 * of the wrong language on start.
 */
export function LanguageSync({
  children,
  preferredLanguages = navigator.languages,
}: LanguageSyncProps) {
  const { watchSettings } = useServices();
  const settings = useWatch(watchSettings);
  const { i18n, t } = useTranslation();

  const language =
    settings.status === 'ready'
      ? resolveUiLanguage(settings.value.uiLanguage, preferredLanguages)
      : undefined;

  useEffect(() => {
    if (language && i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
  }, [i18n, language]);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.title = t('app.title');
  }, [i18n.language, t]);

  // Settings that cannot be read must not lock the user out: keep the current language.
  if (settings.status === 'error') return children;
  if (language === undefined || i18n.language !== language) return null;
  return children;
}
