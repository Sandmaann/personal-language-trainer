import i18next, { type i18n, type Resource } from 'i18next';
import type { UiLanguage } from '../../domain/ui-language';
import { FALLBACK_UI_LANGUAGE } from '../../domain/ui-language';
import de from './locales/de.json';
import en from './locales/en.json';

/** Bundled with the app, so translations work offline without loading files. */
export const bundledResources = {
  en: { translation: en },
  de: { translation: de },
} satisfies Resource;

/**
 * Creates a separate i18next instance instead of configuring the global one, so the app and
 * every test get their own. Components reach it through `I18nextProvider`.
 */
export function createI18n(language: UiLanguage, resources: Resource = bundledResources): i18n {
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: FALLBACK_UI_LANGUAGE,
    supportedLngs: Object.keys(resources),
    resources,
    // Resources are inline, so initialisation can finish synchronously.
    initAsync: false,
    // React escapes rendered text already.
    interpolation: { escapeValue: false },
  });
  return instance;
}
