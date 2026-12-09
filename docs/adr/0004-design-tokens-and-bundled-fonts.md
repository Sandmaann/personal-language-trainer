# 0004: Design tokens and bundled fonts

- Status: Accepted
- Date: 2026-12-08
- Issue: #5

## Context

SPEC §12 asks for colours, spacing and type as CSS variables, light/dark following the system and switchable, accessible base components, and bundled OFL fonts with system fallback. The app is offline first (no CDNs, no external fonts). The maintainer wants the look of their dojo website (PT Sans, Yuji Syuku) without hurting card readability, and fonts must be swappable with little effort. Options for styling were a UI library (MUI, Chakra), a headless library (React Aria, Radix) or plain CSS; for fonts, committed font files or fontsource npm packages.

## Decision

- **Plain CSS, no UI library.** `ui/styles/tokens.css` is the single source for colours, spacing, radii, type and focus ring. Components use CSS Modules and only these variables. A headless library is reconsidered when a complex widget (combobox, menu) is needed.
- **Theme in CSS.** `:root` holds light values, `:root[data-theme='dark']` dark ones, and a `prefers-color-scheme` block applies dark while no `data-theme` is set. `ThemeSync` sets or removes the attribute from the `theme` setting, so `system` needs no JavaScript. A test keeps both dark blocks identical and checks WCAG contrast.
- **Native elements first.** Base components build on `<button>`, fieldset radios and `<dialog>` with `showModal()`, so the browser provides keyboard handling, focus trap and Esc.
- **Fonts via fontsource**, imported only in `ui/styles/fonts.css` and named only through `--font-ui` (PT Sans), `--font-ja` (Klee One) and `--font-display` (Yuji Syuku). Each stack ends in system fonts. Swapping a font means changing one import and one variable. Fontsource splits fonts into unicode-range slices, so the browser fetches only the parts a page uses.
- **Licences** are copied unchanged into `app/public/licenses/`; a test compares them with the packages.

## Consequences

- No component library to learn or upgrade, but every component is written and tested here.
- The font CSS is about 350 kB (137 kB gzip) because of roughly 370 `@font-face` slices for the Japanese fonts. It is render-blocking; precaching (#2) makes it local after the first visit.
- Kanji outside JIS levels 1 and 2 fall back to the system font.
- A short flash of the system theme on reload remains until the settings are loaded.
- A learner setting for the Japanese font only needs to change `--font-ja`.
