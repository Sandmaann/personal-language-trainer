# Milestone 1: Scaffold

Read `CLAUDE.md` and `docs/SPEC.md` sections 3, 5, 12 and 13 before planning. Status is tracked in the GitHub milestone `M1 Scaffold`.

## Goal

A runnable, installable, empty app with tests, quality gates and the architectural skeleton that every later milestone builds on.

## Stories (one GitHub issue each)

- S0.1 Project setup
- S0.2 Installable offline app (PWA)
- S0.3 Data model and local storage
- S0.4 Multilingual UI (i18n)
- S0.5 Design foundations
- S0.6 Privacy foundations
- S0.8 Claude Code project configuration

## Scope

### Repository and tooling

- Folder layout as in SPEC section 5 (`app/`, `modules/`, `docs/`, `testdata/`, `.github/`).
- TypeScript strict, ESLint + Prettier, Vitest + Testing Library, ESLint rule against tests without assertions.
- npm scripts `dev`, `check`, `test`, `build`; documented in `CLAUDE.md`.
- CI on every push and pull request: typecheck, lint, tests with coverage threshold for `domain` and `application`; secret scanning. The CI job has a stable name (e.g. `check`) so it can be used as a required status check.
- Branch protection documented in `docs/developers.md`: ruleset for `main` (pull request required, squash only, linear history, no force pushes, no deletion) and repository merge settings. After the first successful CI run, the maintainer adds the CI job as a required status check. Agents prepare the instructions and remind the maintainer; they do not change repository settings.
- `.gitignore` excludes local data, exports, key files and local Claude Code files (`CLAUDE.local.md`, `.claude/settings.local.json`).
- `docs/adr/` with a short README and ADR template.
- Issue template for stories and pull request template.
- `LICENSE` (AGPL-3.0), `README.md` skeleton, `docs/developers.md`.

### Architecture skeleton

- Layers `domain`, `application`, `adapters`, `ui` with the dependency rule enforced (lint rule or import boundaries).
- Composition root in `main.tsx`, use cases provided via React context.
- Ports for entries, cards, review log, categories and settings with Dexie and in-memory implementations.
- Change subscriptions on repositories and a hook that turns them into React state.

### Data model

- Stores for profile, entries, cards, review log, settings, categories (SPEC section 6).
- UUID, `user_id`, language pair, timestamps on every record; media fields and provenance on entries; exercise variant on cards; event types in the review log.
- Review log append-only in code (no update/delete path).
- Schema version and migration mechanism with a tested example migration.

### PWA

- Installable on Android and iOS, starts without browser chrome.
- Fully usable offline after the first load.
- Unobtrusive "update available" notice without data loss.

### UI foundations

- i18n with `de` and `en`, English fallback, language switch persisted; `lang="ja"` helper.
- CSS variables, light/dark (system default + manual switch, persisted), responsive layout.
- Klee One bundled with its OFL licence; system font fallback.
- Base components: button, input, dialog, list; visible focus, ARIA roles.
- Settings pages "Privacy" and "Sources & licences" (initial content).

### Claude Code and git hooks

- `.claude/settings.json`: allow list for routine commands, deny list (merge, push to `main`, force push, hard reset, reading `.env`), PostToolUse hook formatting edited files with Prettier via `.claude/hooks/format.mjs`.
- Skills `/plan-story` and `/draft-pr` and the read-only `reviewer` subagent (drafts provided; adapt to the final npm scripts and verify).
- Git hooks with husky: lint-staged (format and lint staged files) on pre-commit, commitlint (Conventional Commits) on commit-msg.
- `docs/developers.md` explains the workflow: `/plan-story <issue>` → implementation → `/draft-pr <issue>` → review and squash merge by the maintainer.

### Privacy

- No external scripts, CDNs or fonts; Content Security Policy restricting connections to the app's own origin.
- No tracking or analytics libraries.

## Out of scope

- Card types, reveal stages and scheduling (milestone 2).
- Study session, entry editing, categories UI (milestone 3).
- Profile wizard, imports and backup (milestone 4).
- Mutation testing (milestone 2).
- Hosting decision; a static host for phone testing is enough.

## Acceptance criteria

- `npm install` and `npm run dev` start the app locally.
- `npm run check` runs typecheck, lint and tests; all green; CI runs the same on every push and pull request.
- The CI job is a required status check in the `main` ruleset; a pull request with failing CI cannot be merged.
- A test that has no assertion fails the lint step.
- An import from `ui` into `adapters/dexie` (or from `domain` into React) is rejected by the build or lint.
- Repository contract tests pass against both the Dexie and the in-memory implementation.
- Example migration from schema version 1 to 2 is covered by a test.
- The review log offers no update or delete operation.
- After one load, the app starts and works offline; it can be added to the home screen on Android and iOS.
- Language and theme switches work and persist after reload.
- Klee One loads locally; a network recording of app start shows no requests except loading the app itself.
- Base components are keyboard operable with visible focus.
- A commit message that is not a Conventional Commit is rejected by the commit-msg hook.
- Staged files are formatted and linted on commit.
- `/plan-story` and `/draft-pr` run end to end on a real issue; the reviewer subagent reports findings without editing files.
- `gh pr merge` and pushing to `main` are refused by the Claude Code settings.

## Assumptions

Agreed in the plan:

- S0.1: Single npm package at the repository root, app sources in `app/` (ADR 0001).
- S0.1: Layer rule enforced with `eslint-plugin-boundaries`; assertion-less tests caught by `@vitest/eslint-plugin` (`expect-expect`).
- S0.1: Coverage threshold 90 % (lines, branches, functions, statements) for `domain` and `application`, reported as text in the CI log.
- S0.1: Secret scanning via GitHub native secret scanning and push protection, enabled by the maintainer; no extra CI job.
- S0.1: `npm run check` = typecheck + lint + Prettier check + tests with coverage; CI job `check` also runs `npm run build`.
- S0.1: TypeScript pinned to `~6.0` because typescript-eslint supports only `<6.1`; Node.js 26 LTS via `.nvmrc`.
- S0.1: `main.tsx` only renders the app; the context provider arrives with the first use cases (S0.3).
- S0.8: `git push` to feature branches is not on the Claude Code allow list and stays prompted.
- S0.8: Deny rules are pattern-based and a safety net only; the `main` ruleset is the real protection. The `--no-verify` rules can be bypassed (`-anm`, `HUSKY=0`, `core.hooksPath`).
- S0.8: Commit header (type, scope and summary) at most 72 characters; commit subject case follows the `config-conventional` default (no upper-case start).
- S0.8: Missing issue reference in a commit is a commitlint warning, not an error.
- S0.8: The commitlint test runs the commitlint binary; `@commitlint/lint` and `@commitlint/load` are not direct dependencies.
- S0.8: The PR title check in CI is a separate story (#39).
- S0.9: PR title check runs in its own workflow (`pr-title.yml`, job `pr-title`) so title edits do not rerun the full CI; the title is passed via `env:` and the job never skips (a skipped required check counts as passed).
- S0.9: The title is checked with the same `commitlint.config.js` as commits; a missing reference is only a warning.
- S0.3: Profile is a Dexie table and record type only; its repository comes with the profile wizard (M4).
- S0.3: `userId` is the constant `'local'`, defined once as `LOCAL_USER_ID` in the domain; a later account migration replaces it.
- S0.3: Field names are camelCase (`userId` for `user_id`); snake_case mapping happens at the server boundary later.
- S0.3: Timestamps are ISO 8601 strings from the `Clock` port; IDs come from an `IdGenerator` port (addition to the initial ports in SPEC §5).
- S0.3: The settings record is global per user; its `languagePair` is the active pair. In S0.3 it holds only `uiLanguage` and `theme` (default `system`), without UI.
- S0.3: `exerciseVariant` is a string (`'1'`, `'2'`, later `'3a'` …) so new variants need no schema change.
- S0.3: Cards have no scheduling state or card type yet (added by migration in M2); categories are stored on entries only, cards inherit them via `entryId`.
- S0.3: The app ships schema version 1; the v1 → v2 example migration is test-only but runs through the real migration mechanism.
- S0.3: Records are not re-validated when read from the local database; zod validates use-case input and output and later imports.
- S0.3: Subscriptions emit the current value immediately and after every change (like Dexie `liveQuery`).
- S0.3: The React context carries settings use cases (`watchSettings`, `updateSettings`), not repositories.
- S0.3: New dependencies dexie, zod and fake-indexeddb (dev), each at the latest version.
- S0.3: Port methods are the ones listed in the plan on #3; they cover the acceptance criteria (category index, change subscriptions, review log) before a use case calls them.
- S0.4: i18next with react-i18next (industry standard, chosen over an own module for extensibility); own instance per app or test, resources bundled, `fallbackLng: 'en'`, keys typed from `en.json`.
- S0.4: Only `de` and `en`; `system` resolves via `navigator.languages`, fallback `en`. `de.json` must be complete (test); the fallback is a safety net.
- S0.4: The language comes from the settings (`uiLanguage`), not from the i18next language detector; `<html lang>` follows it. The app renders after the settings have loaded, to avoid a language flash.
- S0.4: React Router introduced with `createBrowserRouter`, routes `/` and `/settings`. Deep-link fallback on GitHub Pages: settled in S0.2.
- S0.4: A lint rule rejects JSX text with letters and string literals in `aria-label`, `title`, `alt`, `placeholder`, `label` (test files excluded); it is a guard rail, not proof.
- S0.4: Language switch uses native form elements until the base components of S0.5.
- S0.5: No UI library; plain CSS with variables (`tokens.css`) and CSS Modules. A headless library is considered only when a complex widget is needed.
- S0.5: Fonts via fontsource (OFL, unicode-range slices): UI font PT Sans (400, 700), Japanese font Klee One (400, 600), decorative font Yuji Syuku (400) for the app mark 学. All imported only in `fonts.css` and used through `--font-ui`, `--font-ja`, `--font-display`, so a font can be swapped in one place. SPEC §12 updated with the maintainer's permission.
- S0.5: OFL licence files ship in `app/public/licenses/`.
- S0.5: Theme resolution in CSS (`data-theme` on `<html>`, media query for `system`); a short background flash on reload is acceptable.
- S0.5: Base components Button, TextField, Dialog (native `<dialog>`), List (`role="list"`), RadioGroup. Focus trap and focus ring are browser features, checked manually on a dev-only overview page (`/dev/components`).
- S0.5: Responsive layout is checked manually; no automated layout tests before Playwright.
- S0.5: A learner setting for the Japanese font is a later story; precaching fonts for offline use belongs to S0.2.
- S0.5: New dependencies `@fontsource/klee-one`, `@fontsource/pt-sans`, `@fontsource/yuji-syuku`, `@testing-library/user-event` (dev), latest versions.
- S0.2: Service worker via `vite-plugin-pwa` (`generateSW`, `registerType: 'prompt'`), only in production builds. New dependencies `vite-plugin-pwa` (dev) and `workbox-window`.
- S0.2: Precache the app shell, PT Sans and the Latin font slices (about 1 MB). Other `.woff2` slices (Japanese, the 学 mark) are cached on first use (cache-first); `.woff` is never cached. Offline, a kanji whose slice was never loaded stays in the system font.
- S0.2: Manifest in English: name "Personal Language Trainer", short name "学 Trainer", both constants in `pwa.config.ts`. Placeholder icon of our own; PNGs generated once with an uncommitted script.
- S0.2: Update notice through an `AppUpdates` port and a service worker adapter; it reloads only when the learner taps "Update". "Later" hides it until the next start. No "ready for offline use" message.
- S0.2: Test host GitHub Pages, deployed from `main` by GitHub Actions under `/personal-language-trainer/` (`BASE_PATH`). Deep links: navigation fallback in the service worker plus `404.html` copied from `index.html` in the deploy workflow. Final hosting stays deferred (SPEC §15).
- S0.2: Offline and home-screen behaviour are checked manually; Playwright comes later.
- S0.6: Content Security Policy as a `<meta>` tag added to production builds only (GitHub Pages sets no custom headers; the dev server needs inline scripts). Strict `'self'` policy without `unsafe-*` or `data:`; font files are never inlined. `frame-ancestors` and reporting are unavailable in a meta tag and are revisited with the hosting decision (SPEC §15).
- S0.6: `connect-src 'self'` in M1; allowing a learner-configured AI provider is decided in the AI milestone, since the policy cannot be widened at runtime.
- S0.6: Settings subpages `/settings/privacy` and `/settings/licenses`. The consents section is a placeholder ("none yet"); no stored consent values.
- S0.6: Licence notices for bundled npm packages are generated at build time by an own Vite plugin (`licenses/third-party.txt`, from the bundled modules), together with a copy of the AGPL text; no new dependency. The file exists only in production builds.
- S0.6: No bundled data yet; the data section of "Sources & licences" comes with the first data in M4.
- S0.6: Criterion "network recording of app start and a study session" is checked manually in M1 for app start, navigation and settings changes; the study session follows in M3 with Playwright.

Found during the work:

- S0.1: `.gitattributes` forces LF line endings; otherwise `core.autocrlf` on Windows makes the Prettier check fail locally.
- S0.1: Existing docs (including SPEC and `.claude/` drafts) were formatted once with Prettier, formatting only (agreed with the maintainer).
- S0.1: `boundaries/dependencies` skips npm packages and unresolvable imports by default; `checkAllOrigins` and `checkUnknownLocals` are enabled so they are evaluated. Imports are resolved with the node resolver bundled with the plugin (`.ts`/`.tsx` extensions).
- S0.1: The coverage threshold passes while `domain` and `application` contain no code yet; a probe file confirmed that uncovered code fails it.
- S0.1: `domain` is type-checked with its own `tsconfig.domain.json` without DOM lib and ambient types (review follow-up, agreed with the maintainer).
- S0.1: Test files in `application` and `ui` may import `app/src/adapters/in-memory/**`; the folder name is fixed here and can be adjusted in S0.3.
- S0.1: Current versions at planning time: React Router 8.5, Dexie 4.4, ts-fsrs 6.0, zod 4.6, Node.js 26 LTS.
- S0.8: The format hook honours only `.prettierignore`, not `.gitignore`, so it can format gitignored files Claude edits (e.g. `CLAUDE.local.md`, test files in `.tmp/`).
- S0.8: Tooling tests that spawn processes run in the Vitest `node` environment (`// @vitest-environment node`); the default stays jsdom.
- S0.8: ESLint now also covers `*.mjs` (the format hook, with Node globals) and ignores `.tmp/` (review finding).
- S0.8: Deny rules were verified manually with harmless variants (`gh pr merge 99999`, `git push origin main --dry-run`, `git reset --hard` with an invalid option, reading `.env`).
- S0.3: The Dexie `settings` table is keyed by `userId` (not `id` plus a unique `userId` index), so saving replaces the one record per user.
- S0.3: fake-indexeddb is registered globally in the Vitest setup; Dexie's `liveQuery` silently emits nothing without the global IndexedDB API.
- S0.3: `watch*` use cases take an `Observer` as a transport argument; only the emitted values must be serialisable. Other use-case input stays free of functions.
- S0.3: `expectTypeOf` counts as an assertion for `vitest/expect-expect` (the review-log type test); `tsc -b` enforces it. The Vitest lint rules also cover `adapters/contract-tests/*.contract.ts`.
- S0.4: Files under `app/src/**/testing/` count as test code for the layer rule (may use in-memory adapters); production code may not import them (`no-restricted-imports`).
- S0.4: The empty `App` component is replaced by `Layout` with the main navigation; unknown paths redirect to `/`.
- S0.4: Bundle grew from 398 kB to 553 kB (gzip 123 kB to 172 kB) with React Router and i18next; Vite warns above 500 kB. Code splitting is left until after the MVP (#43).
- S0.5: Vitest does not load CSS (`?raw` imports come back empty), so the token and font tests live in `tooling/` and read the files as text.
- S0.5: The font CSS is about 350 kB (137 kB gzip) because of roughly 370 unicode-range `@font-face` rules; the JS bundle is unchanged.
- S0.5: The app mark 学 comes from the language files (`app.mark`, same in both) so the UI text lint rule needs no exception; only the dev-only overview page (`app/src/ui/dev/`) is exempt.
- S0.5: jsdom has no `showModal()`; the dialog test stubs it and fires `cancel` for Esc. Real Esc and focus trap are checked manually.
- S0.5: The language setting now uses `RadioGroup`; its save error is rendered after the group instead of inside the fieldset.
- S0.5: Two `SettingsPage` tests failed intermittently: after a language change `LanguageSync` remounts the page and the setting subscribes again, so the radio state can lag behind the heading. The checks now wait with `waitFor` (pre-existing since S0.4).
- S0.2: The placeholder icon is an ensō circle instead of 学: turning the glyph into a path needs font tooling that is not installed, and text in an SVG depends on installed fonts.
- S0.2: Precache is about 1.3 MB (CSS 350 kB and JS 560 kB included). The plugin adds the manifest and its icons to the precache itself, so the glob leaves them out.
- S0.2: `npm audit` reported moderate advisories in `glob`/`minimatch` under `workbox-build` 7.4.1 (latest). Fixed with an `overrides` entry that pins `glob` 15 for `workbox-build`; the precache list is unchanged. Remove it once `workbox-build` updates.
- S0.2: Git Bash rewrites `BASE_PATH=/…/` into a Windows path; local builds with a base path need `MSYS_NO_PATHCONV=1`. CI runs on Linux and is not affected.
- #48: `crypto.randomUUID()` exists only in secure contexts, so saving failed on a phone over `http://<pc-ip>:5173`. The ID generator falls back to a UUID v4 from `crypto.getRandomValues()`.
- S0.2: The `theme-color` meta tags in `index.html` follow only the system theme; with a manual theme that differs from the system, the browser bar colour does not match. A test keeps both values equal to the `--color-surface` tokens.
- S0.2: The `fonts` runtime cache expires slices unused for a year, so slices from an old fontsource version do not stay forever (review finding).
- S0.6: Vite inlined 11 small `.woff` files as `data:` URIs; `build.assetsInlineLimit` now keeps font files separate so `font-src 'self'` holds.
- S0.6: zod 4 probes `new Function` when the first object schema is created; according to zod, strict CSPs report that as a policy violation although zod falls back (not visible in headless Chrome's log either way). `app/src/adapters/system/zod-config.ts` sets `z.config({ jitless: true })` and is the first import of `main.tsx`, before any module defines a schema (review finding).
- S0.6: Checked in headless Chrome against `npm run preview`: start page, settings and both new pages render without CSP violations or console errors, all requests go to the app's origin, the service worker registers, and an external `fetch` is blocked by `connect-src 'self'`.
- S0.6: The licence notices cover the packages rendered into the bundle (dexie, i18next, react, react-dom, react-i18next, react-router, scheduler, workbox-window, zod) the six Workbox modules of the service worker and `vite-plugin-pwa` (its `virtual:pwa-register` client). The modulepreload polyfill is switched off, so no Vite runtime code ships. Fontsource packages are credited as fonts on the page.
- S0.6: The first ESLint rule test timed out once (5 s) under full parallel load: it also paid for loading `eslint.config.js` with all plugins (about 2 s under load). The config now loads once in `beforeAll` with its own timeout.

## To agree on in the plan

- ~~Whether `package.json` lives in `app/` or at the repository root~~: settled in S0.1, see Assumptions.
- ~~How the dependency rule is enforced~~: settled in S0.1, see Assumptions.
- ~~Exact coverage threshold and how it is reported~~: settled in S0.1, see Assumptions.
- ~~Static host for phone testing over HTTPS (S0.2)~~: settled in S0.2, see Assumptions.
- ~~Current versions of React Router, Dexie, ts-fsrs and Node.js LTS~~: recorded in S0.1, see Assumptions.
