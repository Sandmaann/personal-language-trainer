import { useTranslation } from 'react-i18next';
import type { ModuleLabel } from '../domain/language-module';

/** Picks a language module label for the UI language; English is the fallback (ADR 0007). */
export function useModuleLabel(): (label: ModuleLabel) => string {
  const { i18n } = useTranslation();
  const german = i18n.language.startsWith('de');
  return (label) => (german ? (label.de ?? label.en) : label.en);
}
