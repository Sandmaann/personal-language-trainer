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

## Scope

### Repository and tooling
- Folder layout as in SPEC section 5 (`app/`, `modules/`, `docs/`, `testdata/`, `.github/`).
- TypeScript strict, ESLint + Prettier, Vitest + Testing Library, ESLint rule against tests without assertions.
- npm scripts `dev`, `check`, `test`, `build`; documented in `CLAUDE.md`.
- CI on every push and pull request: typecheck, lint, tests with coverage threshold for `domain` and `application`; secret scanning.
- `.gitignore` excludes local data, exports and key files.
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
- A test that has no assertion fails the lint step.
- An import from `ui` into `adapters/dexie` (or from `domain` into React) is rejected by the build or lint.
- Repository contract tests pass against both the Dexie and the in-memory implementation.
- Example migration from schema version 1 to 2 is covered by a test.
- The review log offers no update or delete operation.
- After one load, the app starts and works offline; it can be added to the home screen on Android and iOS.
- Language and theme switches work and persist after reload.
- Klee One loads locally; a network recording of app start shows no requests except loading the app itself.
- Base components are keyboard operable with visible focus.

## Assumptions

Agreed in the plan:
- (filled in during planning)

Found during the work:
- (filled in during implementation)

## To agree on in the plan

- Whether `package.json` lives in `app/` or at the repository root (single package either way).
- How the dependency rule is enforced (ESLint import rules vs. TypeScript project references).
- Exact coverage threshold and how it is reported.
- Static host for phone testing over HTTPS.
- Current versions of React Router, Dexie, ts-fsrs and Node.js LTS.
