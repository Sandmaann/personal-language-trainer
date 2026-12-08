import { settingsValuesSchema, type SettingsValues } from './settings';

/** Languages the UI is translated into: every `uiLanguage` setting except `system`. */
export const UI_LANGUAGES = settingsValuesSchema.shape.uiLanguage.exclude(['system']).options;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

/** Language used when neither the setting nor the browser names a supported one. */
export const FALLBACK_UI_LANGUAGE: UiLanguage = 'en';

/**
 * Picks the UI language: an explicit setting wins; `system` takes the first supported
 * browser language (`de-AT` counts as `de`).
 */
export function resolveUiLanguage(
  setting: SettingsValues['uiLanguage'],
  preferredLanguages: readonly string[],
): UiLanguage {
  if (setting !== 'system') return setting;
  for (const tag of preferredLanguages) {
    const primary = tag.split('-')[0]?.toLowerCase();
    const supported = UI_LANGUAGES.find((language) => language === primary);
    if (supported) return supported;
  }
  return FALLBACK_UI_LANGUAGE;
}
