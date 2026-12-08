import 'i18next';
import type en from './locales/en.json';

// English is the reference language: keys missing from en.json fail the typecheck.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}
