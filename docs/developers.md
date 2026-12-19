# Developer guide

How the code is organised and how to work on it. Decisions and their rationale are in [`SPEC.md`](SPEC.md) and [`adr/`](adr/).

## Setup

- Node.js 26 LTS (see `.nvmrc`), npm.
- `npm install`, then `npm run dev`.
- Line endings are LF everywhere (`.gitattributes`); Prettier checks rely on it.

## Commands

| Command                       | What it does                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run dev`                 | Vite dev server                                                                                        |
| `npm run check`               | typecheck + lint + format check + tests with coverage; must pass before every commit, CI runs the same |
| `npm run test` / `test:watch` | unit and component tests (Vitest)                                                                      |
| `npm run test:coverage`       | tests with coverage thresholds                                                                         |
| `npm run test:mutation`       | mutation tests for `domain` and `application` (Stryker); not part of `check`                           |
| `npm run lint`                | ESLint, including layer boundaries                                                                     |
| `npm run format`              | format all files with Prettier                                                                         |
| `npm run typecheck`           | TypeScript project references (`tsc -b`)                                                               |
| `npm run build` / `preview`   | production build into `dist/` / serve it locally                                                       |

## Code structure

One npm package at the repository root ([ADR 0001](adr/0001-single-package-at-repository-root.md)).

```
app/index.html          Vite entry (Vite root is app/)
app/src/main.tsx        composition root: wires adapters into use cases
app/src/domain/         business rules, plain TypeScript
app/src/application/    use cases and ports (repository interfaces)
app/src/adapters/       port implementations (Dexie, in-memory, …)
app/src/ui/             React components and hooks
modules/<lang>/         language modules (JSON configuration, ADR 0007; optional code extensions, ADR 0008)
testdata/               freely licensed or self-written test data with source and licence
tooling/                test setup, tests for the tooling, own Vite plugins (tooling/vite/)
```

TypeScript configs:

- `tsconfig.domain.json` for `app/src/domain` and `modules/`: ECMAScript only, without DOM lib or ambient `@types`. Browser and Node APIs (`document`, `localStorage`, `crypto`, …) do not type-check there; side effects such as IDs and time come in through ports. A canary file in `tooling/fixtures/domain-globals/` keeps the project non-empty and shows that `Date` and `Intl` stay available.
- `tsconfig.app.json` for the rest of `app/src` (browser).
- `tsconfig.node.json` for config files and `tooling/` tests (Node).

### Layer rule

Dependencies point inward only. `eslint-plugin-boundaries` enforces this in `eslint.config.js`:

| From          | May import                          |
| ------------- | ----------------------------------- |
| `domain`      | `domain`                            |
| `application` | `application`, `domain`             |
| `adapters`    | `adapters`, `application`, `domain` |
| `ui`          | `ui`, `application`, `domain`       |
| `modules`     | `modules`, `domain`                 |
| `main.tsx`    | all layers and `modules`            |
| `ui/dev/`     | as `ui`, plus `testdata`            |

Also: no React or React-bound packages (`react*`) in `domain`, `application` and `modules`, and `dexie` only in `adapters`. Imports that resolve to no layer are rejected too, and so are imports from new files directly under `app/src/` other than `main.tsx`. `modules/` is its own element type: only `main.tsx` may import a module, and module code follows the domain rules.

Exception for tests: test files in `application` and `ui` may import `app/src/adapters/in-memory/**`, so use cases and hooks can be tested against in-memory adapters. Production code may not. `tooling/domain-environment.test.ts` checks the domain type environment. `tooling/eslint-rules.test.ts` covers the rule with fixture files in `tooling/fixtures/`. When you change the rule, update the tests.

### Language modules

Decisions: [ADR 0007](adr/0007-language-modules-as-validated-json.md).

- `modules/<lang>/module.json` defines entry types (fields), card types (stages) and system categories. The schema is `languageModuleSchema` in `domain/language-module.ts`; besides the shape it checks that stages show only fields of their entry type, follow question → help* → answer → extra*, that IDs are unique and that every entry type has a card type created by default (`createdByDefault`, missing means yes).
- `main.tsx` picks the module for the target language from `LANGUAGE_MODULES`, validates it at start and passes it to the use cases. A new language: add its JSON and one entry there.
- Entry type, card type and field IDs are stored in entries and cards. Never rename or remove a released ID without a data migration; labels and stages can change freely.
- Fields declare `language: 'target' | 'source'`; the UI marks target text with `lang`, and furigana are only allowed on target fields. Help and extra stages may have a `label` (required for extras, which get one button each).
- Labels are `{ en, de }`; `en` is required as the fallback (`useModuleLabel` in the UI). `modules/ja/module.test.ts` checks the Japanese module, including German labels for everything.
- System categories have fixed UUIDs. `syncSystemCategories` creates missing ones at every start and leaves existing ones unchanged.
- `createEntry` validates fields against the entry type (`validateEntryFields`) and saves the entry with one card per chosen card type (`createCardsForEntry`). Without a choice it takes `defaultCardTypes` (`domain/card-type-rules.ts`): category rules (combined) over the setting per entry type over the module's `createdByDefault`. The entry form loads the same default through `getCardTypeDefaults` and follows it until the learner changes the directions.
- `main.tsx` also passes the validated module to the UI as plain data (`AppServices.languageModule`).
- Code extensions (ADR 0008): `modules/<lang>/index.ts` exports `{ config, extensions }`; `extensions` implements `LanguageExtensions` from `domain/language-extensions.ts`. Every member is optional with a neutral fallback (`rubyTextParser` falls back to plain text), so a module without special rules is JSON only. `main.tsx` passes extensions to the UI through `AppServices` (e.g. `parseRubyText`, `isTargetScript`). `isTargetScript` (Japanese: kana or kanji, `modules/ja/script.ts`) decides whether data without a declared language, such as own categories, gets the module's `lang`.
- Furigana: `modules/ja/furigana.ts` (ported from jlpt-prep, MIT, notice in the header) turns `漢字[かんじ]` into ruby segments; malformed notation stays text. Its tests are the ported ones.
- Domain and use-case tests use the invented module from `domain/testing/language-module.ts`, not `ja`. `tooling/language-neutral-core.test.ts` fails on kana or kanji in non-test code of `domain` and `application`.

### Card reveal and key bindings

- `domain/card-reveal.ts` is a pure state machine for a free flashcard (SPEC §8): `planReveal` drops help and extra stages that would add nothing (empty fields, furigana for text without readings, via `hasRubyReading`), then `revealHelp`, `flip`, `revealExtra` and `revealNextExtra` move through it. `visibleFields` lists each field once, with furigana on as soon as a revealed stage shows them. Furigana are also a help of their own: `revealFurigana` shows all readings before flipping and counts as one help stage (SPEC §7). Flipping shows all help stages and all readings; `helpStagesUsed` counts only what was revealed before.
- `ui/cards/RevealCard` renders it: buttons with key hints (a "Furigana" button only while readings are hidden), one button per extra after flipping, and with `onRate` the rating buttons (keys 1–4, 0). After help only Again, Hard and "don't know" are enabled (`allowedRatings`). `onRate({ answer, helpStagesUsed, answerDurationMs })` fires once; the duration runs from showing the card. It takes the focus when shown and listens on `document`. Inside the card its keys win, also over a focused card button; a focused button outside the card, inputs and Ctrl/Alt/Meta keep their keys.
- Keys live in one place: `domain/key-bindings.ts` (named actions, defaults from SPEC §12, `F` for furigana, `E`/`R`/`T` for extras). Settings store only changed keys (`keyBindings`); a merge that uses a key twice is rejected. Components get the bindings as a prop from `useKeyBindings()`. Learners change them on `/settings/keyboard` (`pages/KeyboardSettingsPage.tsx`): `reassignKey` reports `assigned`, `conflict` (the page offers a swap via `swapKeys`) or `unusable` (invalid, Esc, Tab), and the page also refuses keys pressed with Ctrl/Alt/Meta; overrides keep only keys that differ from the defaults, so reset stores `{}`. The new key is read on the focused "Change" button, not by a document listener.
- `/dev/card` (dev server only) shows every card of `testdata/ja-sample-entries.json` and, after rating, the due date FSRS computes for a new card. It stores nothing.

### Rating and scheduling

Decisions: [ADR 0009](adr/0009-card-state-as-a-rebuildable-cache.md).

- `domain/scheduling.ts` is the only place that imports ts-fsrs and holds its settings (FSRS-7 defaults, retention 0.9, deterministic fuzz). `createScheduler()` returns `initialState` and `applyRating` on a plain `CardState`; `rebuildCardState` replays a card's rating events (refresh events skipped).
- `main.tsx` creates the scheduler in the background and passes the pending promise on; nothing else waits for it.
- `application/reviews/rate-card.ts` appends one rating event, then saves the state in `CardStateRepository` (Dexie table `cardStates`, key `cardId`, index `due`). A state that is missing, unreadable or does not match the log (`matchesLog` in `domain/scheduling.ts`: number of ratings, last review time) is rebuilt from the log first. Expected failures are error values: `card-not-found`, `rating-not-allowed`, `scheduler-unavailable`.
- Card state is a cache and may be cleared at any time. Read it only after `matchesLog` confirms it or after a rebuild from the log; the entry progress view is the one exception and falls back to the cached state when the scheduler cannot load. Counts and rates always come from the log. Changing FSRS settings affects future intervals only, unless all states are rebuilt.

### Study session

Decisions: [ADR 0010](adr/0010-study-day-and-session-queue-from-data.md).

- `domain/study-day.ts`: a study day runs from 04:00 to 04:00 local time; `Clock.utcOffsetMinutes` gives the offset, so the domain needs no browser API.
- `domain/session-queue.ts` (`buildSessionQueue`): due learning cards, reviews due today, new cards up to `newCardsPerDay` (new cards started earlier today count), then learning cards due within `LEARN_AHEAD_MS` (20 min). Later learning cards wait (`nextDue`). Every queued card carries its stack (`new`, `learning`, `review`). A card is left out if a sibling was rated today or is ahead in the queue.
- `domain/session-summary.ts`: known at first try (Hard per setting `hardCountsAsKnown`), first answers, help share, time, new/reviewed/repeated cards. A card counts as new if all its ratings fall in the session (`reps`).
- `application/session/`: `getSessionQueue` reads all cards, states and entries plus today's events and rebuilds the queue on every call (cards with stack, counts per stack, `nextDue`); `getStudyCard`; `getSessionSummary` (from the log since the session start). `loadTodayQueue` is the one place that loads and builds today's queue; `getTodayOverview` (start page) uses it too, so its numbers always match the session counters. "Reviews due" counts cards; "New" and "Done today" count entries (`entryOfCard`).
- `/entries/new?type=<id>` preselects an entry type (validated with `requestedEntryType`; unknown values fall back to the first type). The entry type ID `sentence` (`SENTENCE_ENTRY_TYPE`) is a convention across modules: if a module has it, "Add own sentence" on the start page opens the form with it.
- `/learn` (`ui/session/LearnPage.tsx`) keeps only `?since=` and reloads the queue after every rating; there is no stored session. Counters per stack use `--color-stack-*` tokens; Summary parts can be hidden (`hiddenSummaryParts`). `getSessionQueue` returns `waitMs` (computed with the `Clock`) when only later learning cards are left; the UI only schedules the reload.
- Undo ([ADR 0012](adr/0012-undo-deletes-the-last-rating.md)): `undoLastRating({ since })` deletes the latest rating since the session start with `ReviewLog.remove` and rebuilds that card's state. `getSessionQueue` reports `canUndo`; the page shows "Undo" (key binding `undo`, default `z`) and brings the undone card back first. Nothing else may call `remove`.
- Performance: the queue reads every card, card state and entry on each call. Fine for hand-made data; watch it after large imports (M4) and query due cards via the `cardStates.due` index if needed.

### Entries

- `/entries/new` (`ui/entries/NewEntryPage.tsx`) loads, checks and saves; `EntryForm` only renders the fields of an entry type from the module and emits changes, so #14 can reuse it in a dialog.
- Duplicates: `domain/duplicate-entries.ts`. The main field is the first required target-language field, the answer the first required source-language field (`duplicateKeyFields`). Strong = same main field including readings; light = same written form with other readings, or same answer (case ignored). Spaces never count. The written form comes from the module's `parseRubyText`, so the core stays language-neutral.
- Field texts are limited to `MAX_FIELD_LENGTH` (2000) in `createEntry`.
- Recently used categories = categories of the newest entry (`getRecentCategoryIds`); the setting `preselectRecentCategories` (default on) switches the preselection off.
- System categories show their module label in the UI language and keep the module order (`useCategoryGroups`).
- Progress per entry: `domain/entry-progress.ts` (`entryProgress`) combines the active cards into status (new, learning, learned = all active cards in the review phase), reviews, share known (Hard per `hardCountsAsKnown`), next due and due today; suspended cards only get their own values in `cards`. `getEntryProgress` computes it on every call from cards, cached states and the log; an outdated state is rebuilt but not written back. `EntryProgress` on the entry page shows it, the values per direction in a closed `<details>`. Reuse it for lists (#30) instead of counting cards.

### Categories

Decisions: [ADR 0013](adr/0013-hidden-flag-and-hard-delete-for-categories.md).

- `domain/category.ts`: `parseCategoryInput` reads `Group: value` or `value` (first colon, trimmed, at most 100 characters); `findMatchingCategory` ignores case and lets system categories match in every module language.
- Use cases in `application/categories/`: `createCategory` returns a matching category (hidden ones included) instead of a duplicate; `renameCategory`, `mergeCategories` and `deleteCategory` only touch own categories and report `name-taken`, `system` etc. as values; `setCategoryHidden` only system ones. `reassignEntries` changes all entries with the category (also suspended and deleted) before the record is removed.
- `listCategories` returns `hidden` and `entryCount` (entries not deleted), counted from one read of all entries.
- Entry form: `CategoryPicker` filters by `Group: value`, offers "Add" without an exact match (also Enter) and leaves hidden categories out unless assigned. `useCreateCategory` calls the use case; the page reloads the list and selects the category.
- `/settings/categories` (`pages/CategorySettingsPage.tsx`): own categories with Rename, Merge, Delete (confirmation with `entryCount`); system categories with Hide/Show.
- `/settings/card-types` (`pages/CardTypeSettingsPage.tsx`): per entry type with more than one card type, the default (`cardTypeDefaults` in settings via `setCardTypeDefault`, stored only where it differs from the module) and rules per category (`cardTypes` on the category record, `setCategoryCardTypes`). Hidden categories get no new rules. The page runs its saves one after another, so quick clicks build on each other. Deleting or merging away a category drops its rule with the record.
- Editing, deleting and suspending ([ADR 0011](adr/0011-deleted-and-suspended-entries-as-flags.md)): `EditEntryDialog` (entry page and study session) uses `updateEntry`, `deleteEntry` (sets `deletedAt`) and `setEntrySuspended`. Cards, card state and the log stay. `isDeletedEntry` hides an entry everywhere; `isStudiedEntry` also leaves suspended entries out of the session. Suspended entries still count as duplicates. With `cardTypes`, `updateEntry` also changes the practice directions (`planCardChanges`): a new one gets a fresh card, a removed one is suspended (`suspended` on the card, `isActiveCard`), and choosing it again resumes that card with its progress. Suspended cards stay out of the queue, but their ratings today still keep siblings out.
- While any `<dialog>` is open, `RevealCard` ignores its keys.
- Component tests: `tooling/vitest.setup.ts` stands in for `showModal`/`close`, which jsdom lacks.

### Local data

Decisions: [ADR 0002](adr/0002-local-data-model-and-schema-migrations.md).

- Record schemas (zod) and types: `app/src/domain/*.ts`. Every record extends `baseRecordSchema`.
- Ports: `app/src/application/ports/`. `watch*` methods take an `Observer` and emit the current value right away, then after every change.
- Implementations: `adapters/dexie/` (app) and `adapters/in-memory/` (tests). Both run the shared suites in `adapters/contract-tests/`. A new port method gets a contract test first.
- The review log has no update; its only delete is `remove`, for undo (ADR 0012). A type test and the contract suite check this.
- React: `main.tsx` binds the use cases to their adapters and passes them through `ServicesProvider`. Components read them with `useServices()` and subscribe with `useWatch()`.
- `userId` is `LOCAL_USER_ID` (`'local'`), referenced only by `main.tsx`. Accounts later replace it with a migration.

Changing the schema: append a step to `SCHEMA_VERSIONS` in `adapters/dexie/database.ts` (new `version`, the changed `stores`, an `upgrade` for existing data). Never edit a released step. Add a migration test like `adapters/dexie/migration.test.ts`, which writes data with the old versions and opens the database with the new list.

### UI text and routing

Decisions: [ADR 0003](adr/0003-i18next-for-ui-strings.md).

- Texts live in `app/src/ui/i18n/locales/en.json` (reference) and `de.json`. Components use `useTranslation()` and `t('key')`. Unknown keys fail the typecheck, and a test fails if `de.json` lacks a key from `en.json`.
- Lint rejects JSX text with letters and literals in `aria-label`, `title`, `alt`, `placeholder` and `label` outside tests. Text passed through other props is not checked.
- Japanese from data goes through `<JapaneseText>` (`lang="ja"`).
- `LanguageSync` applies the saved `uiLanguage` to i18next, `<html lang>` and the title, and renders the app only once the language matches.
- Routes: `app/src/ui/routes.tsx` (`/`, `/learn`, `/entries/new`, `/entries/:entryId`, `/settings`; unknown paths redirect to `/`). `main.tsx` uses `createBrowserRouter` with Vite's `BASE_URL` as basename.
- Component tests render the app with `renderApp()` from `ui/testing/render.tsx` (memory router, fresh i18n instance, in-memory services from `ui/testing/services.ts`). Files under `testing/` count as test code; production code may not import them.

### Styles and components

Decisions: [ADR 0004](adr/0004-design-tokens-and-bundled-fonts.md).

- `ui/styles/tokens.css`: every colour, spacing, radius, font size, the touch-target size and the focus ring as CSS variables. Components use CSS Modules (`*.module.css`) with these variables only, never their own colours or fonts.
- Themes: light in `:root`, dark in `:root[data-theme='dark']` and again in the `prefers-color-scheme` block (keep both identical). `ThemeSync` sets `data-theme` from the `theme` setting and removes it for `system`.
- `ui/styles/fonts.css` is the only place that imports and names fonts (`--font-ui`, `--font-ja`, `--font-display`). To swap a font, change its import and variable, and replace its licence file in `app/public/licenses/` (the test compares it with the package).
- `ui/styles/global.css`: base styles, `:lang(ja)` uses `--font-ja`, one `:focus-visible` ring.
- Base components in `ui/components/`: `Button`, `ButtonLink` (a router link styled as a button, optionally large), `TextField`, `Select` (native select, styled like a text field), `Dialog`, `List`/`ListItem`, `RadioGroup`, `FuriganaText`. They render and emit events only.
- `FuriganaText` (`text`, `showFurigana`) renders ruby from the parser in `AppServices`. Hidden readings stay in the layout (`visibility: hidden`, `aria-hidden`). Test services use the plain-text fallback; component tests pass their own parser, because the UI may not import modules.
- `/dev/components` shows all of them; the route exists only in the dev server. Use it to check focus, keyboard, both themes and the phone layout. Its demo texts are exempt from the UI text rule.
- Vitest does not load CSS. The token and font checks read the files as text (`tooling/design-tokens.test.ts`, `tooling/fonts.test.ts`). jsdom has no `showModal()`; the dialog test stubs it.
- CSS Module classes are typed `string | undefined`; join them (`[a, b].join(' ')`) or use `?? ''` where a prop needs a string.

### Offline app (PWA)

Decisions: [ADR 0005](adr/0005-service-worker-caching-and-updates.md).

- `pwa.config.ts` at the repository root holds the manifest (names, colours, icons) and the Workbox settings; `vite.config.ts` passes it to `vite-plugin-pwa`. `tooling/pwa-config.test.ts` checks it, including that the colours match `tokens.css`.
- The service worker exists only in production builds. Test it with `npm run build && npm run preview`, then DevTools → Application (service worker, cache) and Network → Offline.
- Precached: shell, PT Sans and Latin font slices. Other `.woff2` slices are cached on first use (cache `fonts`). New file types that must work offline need a pattern in `PRECACHE_PATTERNS`.
- Updates: `main.tsx` passes `registerSW` to `createServiceWorkerUpdates` (`adapters/pwa/`). `UpdateNotice` in the layout shows the notice; tests use `createInMemoryAppUpdates` through `createTestServices`.
- Icons in `app/public/` are placeholders generated once from `icon.svg` with `npx @vite-pwa/assets-generator` (accent background for the maskable and Apple icons).
- Base path: `BASE_PATH` (default `/`). Locally in Git Bash, set `MSYS_NO_PATHCONV=1`, otherwise the path is rewritten to a Windows path.
- Deployment: `.github/workflows/pages.yml` builds with `BASE_PATH=/<repository>/`, copies `index.html` to `404.html` and deploys to GitHub Pages on every push to `main`.

### Privacy and licences

Decisions: [ADR 0006](adr/0006-content-security-policy-and-licence-notices.md).

- The Content Security Policy lives in `csp.config.ts` and is added as a `<meta>` tag to production builds only. Everything must come from the app's own origin: no inline scripts or styles, no `eval`, no `data:` URLs. Check changes with `npm run build && npm run preview` and the browser console; the dev server runs without the policy.
- `tooling/privacy.test.ts` fails on URLs to other hosts in app code, styles and `index.html` (only the source code link in `ui/licenses/credits.ts` is allowed), on runtime dependencies missing from its approved list, and on known tracking packages in the lockfile. Before approving a new dependency, check that it makes no requests.
- The build writes `licenses/third-party.txt` (licences of the bundled npm packages) and `licenses/AGPL-3.0.txt`. Code the plugin cannot see in the bundle (Workbox modules in the service worker, the `virtual:pwa-register` client) is listed in `EXTRA_LICENSED_PACKAGES` in `vite.config.ts`. The modulepreload polyfill is off, so no Vite runtime code ships.
- Fonts and ported code are credited in `ui/licenses/credits.ts` (`FONT_CREDITS`, `CODE_CREDITS`); `tooling/licenses.test.ts` keeps both lists in step with the licence files in `app/public/licenses/`. Ported files keep the original copyright notice in their header. Bundled data (from M4) gets its attribution there too.

## Testing

- Vitest with jsdom and Testing Library; test files sit next to the code as `*.test.ts(x)`.
- Imports come from `vitest` explicitly (no globals). Every test needs an assertion (`vitest/expect-expect`).
- Domain and use cases are tested against in-memory adapters, not Dexie.
- Dexie tests run on fake-indexeddb, registered globally in `tooling/vitest.setup.ts` (Dexie's `liveQuery` only works with the global IndexedDB API). `adapters/dexie/test-database.ts` creates a fresh database per test.
- Type-level assertions (`expectTypeOf`) count as assertions for the lint rule; `tsc -b` fails on them.
- Coverage (v8) is measured and enforced only for `app/src/domain` and `app/src/application`: 90 % for lines, branches, functions and statements. The UI has no quota. The report is printed as text in the CI log.

### Mutation testing

- Stryker (`stryker.config.mjs`) changes small pieces of `domain` and `application` code and runs the Vitest tests against each change. A surviving mutant means no test noticed the change.
- Score target (SPEC §13): 80 % and above is good, below 70 % is weak. It is reported, not enforced; the run never fails on the score.
- `npm run test:mutation` takes about three minutes; the report is in `reports/mutation/index.html`. `npm run test:mutation -- --incremental` reuses `reports/stryker-incremental.json` and only tests mutants in changed source or test files. It does not notice changes to `vite.config.ts`, `tooling/vitest.setup.ts`, `stryker.config.mjs` or dependencies; after such a change run `npm run test:mutation -- --incremental --force` once to refresh the results.
- CI job `mutation` runs on every push with `--incremental`. The incremental file lives in the Actions cache (a new branch starts from `main`'s), the score is in the job log and the HTML report is the `mutation-report` artifact. It is not a required check.
- Most mutants in zod schemas are static (they run at import time), so Stryker runs all tests for them. That is why a full run is slow.

## Workflow

One GitHub issue per story, one branch per issue (`<issue-number>-<short-name>`).

1. `/plan-story <issue>`: Claude Code reads the issue, SPEC and milestone, asks about open points and presents a plan. After approval it posts the plan on the issue, records the assumptions in the milestone document and creates the branch.
2. Implementation in small commits, `npm run check` green before each.
3. `/draft-pr <issue>`: runs `npm run check` and the read-only `reviewer` subagent, maps acceptance criteria to tests, pushes and opens a draft pull request. "Decisions" is left for the maintainer.
4. The maintainer reviews, marks the pull request ready, and squash-merges. Claude Code never merges.

## Commits

Conventional Commits: `<type>(<scope>): <summary>`, header (the whole first line) at most 72 characters. Allowed types are listed in `commitlint.config.js`. Footer `Refs #<issue>`; a missing reference is a warning, not an error. With a squash merge, the pull request title becomes the commit on `main`, so it follows the same format; the CI job `pr-title` checks it.

## Git hooks

husky installs the hooks on `npm install` (`prepare` script):

- `pre-commit` runs lint-staged on staged files: Prettier and then ESLint for `*.{ts,tsx,js,mjs}`, Prettier only for everything else. The globs do not overlap, because lint-staged runs different globs in parallel.
- `commit-msg` runs commitlint; a non-conforming message rejects the commit.

`tooling/commitlint.test.ts` covers the commitlint rules.

## Claude Code configuration

Committed in `.claude/`; local overrides go into `.claude/settings.local.json` and `CLAUDE.local.md` (both gitignored).

- `settings.json`
  - allow list: routine commands (npm scripts, read-only and committing git commands, reading issues and pull requests, `gh pr create --draft`).
  - deny list: `gh pr merge`, `gh pr ready`, pushing to `main`, force pushes (including `--force-with-lease`), `git reset --hard`, `git commit --no-verify`/`-n`, reading `.env` files.
  - Anything else prompts.
- `hooks/format.mjs`: PostToolUse hook that formats files edited by Claude with the Prettier Node API. It skips files outside the project and in `.prettierignore`, and always exits 0. Covered by `tooling/format-hook.test.ts`.
- `skills/plan-story`, `skills/draft-pr`: the workflow above.
- `agents/reviewer.md`: read-only review against SPEC, CLAUDE.md and the definition of done. It cannot run git; `/draft-pr` passes it the diff, commit messages and pull request title.

### Limits

Deny rules match command patterns. They are a safety net, not a guarantee:

- A plain `git push` while on `main`, `+main` refspecs or `cat .env` through the shell are not caught. The `main` ruleset (below) is the real protection.
- The `--no-verify` rules can be bypassed: combined flags (`git commit -anm …`), `HUSKY=0`, or a changed `core.hooksPath`. CI runs the same checks.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, `npm run check`, `npm run build`. The job is named **`check`**. Do not rename it, because the `main` ruleset requires it. The second job, **`mutation`**, runs on pushes only and is not required (see [Mutation testing](#mutation-testing)).

`.github/workflows/pr-title.yml` checks the pull request title with commitlint whenever a pull request is opened, edited, updated or reopened. The job is named **`pr-title`**. It runs in its own workflow so that a title edit does not rerun the full check. The title is passed through `env:` and never interpolated into the script, so a crafted title cannot run shell code. The job has no `if:` to skip body-only edits, because a skipped required check counts as passed.

## Repository settings (maintainer)

Agents do not change repository settings. They only remind the maintainer.

### Merge settings

Settings → General → Pull Requests:

- Allow squash merging only (merge commits and rebase merging off).
- Default squash commit message: pull request title and description.
- Automatically delete head branches: on.

### Ruleset for `main`

Settings → Rules → Rulesets → New branch ruleset, target the default branch, enforcement active:

- Restrict deletions.
- Require linear history.
- Require a pull request before merging; allowed merge method: squash.
- Block force pushes.
- Require status checks to pass: add **`check`** and **`pr-title`** after their first run (GitHub lists only checks that have run). Also turn on "Require branches to be up to date before merging".

After that, a pull request with failing CI cannot be merged.

### GitHub Pages

Settings → Pages → Build and deployment → Source: **GitHub Actions**. The `Pages` workflow deploys from `main`; the URL appears in the workflow run and under Settings → Pages.

### Secret scanning

Settings → Advanced Security (or "Code security"):

- Secret Protection / secret scanning: enable.
- Push protection: enable, so pushes that contain detected secrets are blocked.

Both are free for public repositories.
