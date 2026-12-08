# 0003: i18next for UI strings

- Status: Accepted
- Date: 2026-12-08
- Issue: #4

## Context

SPEC §12 requires UI strings from `de` and `en` files with English fallback, switchable in settings. CLAUDE.md forbids hard-coded UI text. The options were a small own module (typed JSON dictionaries, `t()` with fallback, about 60 lines, no dependency) or i18next with react-i18next, the de-facto standard in React. More UI languages, plurals and formatting are likely later.

## Decision

- **i18next + react-i18next.** The maintainer chose the standard over an own module: plurals, interpolation and namespaces exist when needed, and the pattern is familiar to contributors.
- **One instance per app or test** (`createI18n`), passed through `I18nextProvider`. No global instance, so tests stay isolated.
- **Bundled resources**, no backend plugin: translations work offline and initialise synchronously.
- **Typed keys from `en.json`** (`CustomTypeOptions`): an unknown key fails the typecheck. `de.json` must have the same keys (type check and test). `fallbackLng: 'en'` is a safety net.
- **Language from the settings** (`uiLanguage`: `system | de | en`), not from the i18next language detector. `system` resolves through `navigator.languages` in the domain (`resolveUiLanguage`). `LanguageSync` applies it to i18next, `<html lang>` and the document title.
- **Lint guard rail:** JSX text with letters and literals in text attributes are rejected outside tests.

## Consequences

- Bundle size: together with React Router (also added in #4) the app bundle grew from 398 kB to 553 kB (gzip 123 kB to 172 kB).
- Replacing i18next later means swapping `createI18n` and `useTranslation`. The JSON files stay.
- A new language means a new JSON file and a value in the `uiLanguage` settings enum (`UI_LANGUAGES` is derived from it); the completeness test covers the file.
- Text that reaches the UI through props or variables is not caught by the lint rule. Reviews still have to check it.
