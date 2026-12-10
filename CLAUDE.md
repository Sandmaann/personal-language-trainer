# Personal Language Trainer

A local-first learning app: learners build their own study material from courses, worksheets and the sentences they actually want to say, then review it with spaced repetition and targeted exercises. Japanese is the first language module.

## Read first (on demand, not all at once)

- `docs/SPEC.md` holds all decisions and their rationale. It is **binding** and wins on any conflict, including with this file.
- The current milestone in `docs/milestones/` defines scope, out of scope, acceptance criteria, assumptions and open points. Progress and status are tracked in GitHub (milestones and issues), not in the documents.
- The GitHub issue you are working on holds the story and its acceptance criteria.
- `docs/exercise-format.md` (created in milestone 5) is the single source for the exercise format. Link to it, do not copy it.
- `docs/developers.md` describes code structure and local development (created in milestone 1).
- `docs/adr/` holds architecture decision records for significant decisions.

## Language

- Code, comments, commit messages, pull requests and documentation: **English**.
- UI: German and English via i18n files, English as fallback. Never hard-code UI text.
- Japanese text in the UI is marked with `lang="ja"`.

## Communication style

- Chat: short and precise, no filler. Details only on request.
- Developer documentation: short and precise. Explain decisions, not the obvious.
- Commit messages and pull requests: concrete and factual. No marketing language, no generic phrases ("This PR introduces a comprehensive…").
- UI text: short, friendly, never blaming. No guilt messages ("streak lost"), no alarm colours for backlog.

## Tech stack (fixed, do not change without asking)

- TypeScript (strict), React, Vite, PWA via the Vite PWA plugin
- Routing: React Router (SPA mode, no SSR)
- Local storage: Dexie (IndexedDB), only behind repository interfaces
- Scheduling: ts-fsrs
- Validation: zod (imports, AI responses, URL parameters, use-case input/output)
- Tests: Vitest + Testing Library; StrykerJS for mutation testing (from milestone 2); Playwright later
- Lint/format: ESLint + Prettier; git hooks with husky, lint-staged and commitlint
- Package manager: npm, Node.js current LTS
- Later (not before the server milestone): Python, FastAPI, Pydantic, PostgreSQL

## Commands

Requires Node.js 26 LTS (`.nvmrc`). Details in `docs/developers.md`.

```
npm run dev            # start the app locally (Vite dev server)
npm run check          # typecheck + lint + format check + tests with coverage (must pass before every commit; CI runs the same)
npm run test           # unit and component tests
npm run test:watch     # tests in watch mode
npm run test:coverage  # tests with coverage thresholds for domain and application
npm run lint           # ESLint, including layer boundaries
npm run format         # format all files with Prettier
npm run format:check   # check formatting only
npm run typecheck      # TypeScript only
npm run test:mutation  # mutation tests for domain and application (from milestone 2)
npm run build          # production build into dist/
npm run preview        # serve the production build locally
```

## Architecture rules

- **Layers, dependencies point inward only:** `ui → application → domain`. Adapters implement ports defined in `application`.
- **Domain** is plain TypeScript: no React, no Dexie, no browser APIs. All business rules live here (cards, scheduling, learning rhythm, validation); language-specific rules such as the furigana parser live in `modules/<lang>/` (ADR 0008).
- **Use cases** are the app's API: serialisable input and output defined with zod, no React types and no functions inside. They receive their dependencies as arguments.
- **Dependency injection by hand:** wire adapters into use cases in one place (`main.tsx`, composition root) and pass them to React via context. No DI container.
- **Data access:** one small repository interface per aggregate (entries, cards, review log, categories, settings), with only the methods actually needed. Two implementations: Dexie and in-memory (tests). No generic repository, no mapping layers without need.
- **Dexie never in components.** Repositories expose change subscriptions; small hooks turn them into React state.
- **UI components** render and emit events only. Base components (button, dialog, `FuriganaText` …) and feature components (card, multiple-choice task …) contain no data access and no business logic.
- **Review log is append-only**, except undoing ratings of the current session (SPEC §6, ADR 0012). Card state is a derived cache and must be rebuildable from the log. Statistics are always computed from raw events, never stored.
- **Language specifics** live in `modules/<lang>/` as configuration; code extensions for a language stay inside that module.
- **Offline first:** no network access at runtime except for a feature the user explicitly triggers (AI, later sync). No CDNs, no external fonts, no telemetry.
- **Untrusted content** (imports, AI responses) is validated with zod, size-limited and rendered as text only. Never render HTML from data.
- **Stable IDs:** UUIDs, never reused or changed. Imports match by ID.

## Working method

- Before implementing a milestone or a larger story: read the SPEC section and the milestone, **present a plan and wait for approval**.
- Story workflow: `/plan-story <issue>` → implement on the feature branch → `/draft-pr <issue>` (includes a run of the `reviewer` subagent).
- **Ask when something is unclear instead of guessing.** Record assumptions under "Assumptions" in the milestone document.
- Implement only the scope of the current issue or milestone. No extras, no unrelated refactoring.
- Work in small, reviewable steps: one commit per step, `npm run check` green before every commit.
- Ship tests with the code. Acceptance criteria become automated tests where sensible.
- If the implementation would deviate from the SPEC, report it and wait for a decision. **Never edit the SPEC on your own.**
- At the end of a story: update docs touched by the change, open the pull request as a draft and summarise what the user should test.

## Plans, decisions and other artefacts

- **Approved plan:** post it as a comment on the GitHub issue (`git later gh issue comment <number> --body-file …`). Do not commit plan files.
- **Assumptions:** record what was agreed in the plan and what was found during the work under "Assumptions" in the milestone document.
- **Significant decisions** (architecture, data model, libraries, trade-offs that are hard to reverse): propose a short ADR in `docs/adr/NNNN-title.md` (context, decision, consequences; half a page). The user approves it before it is committed. If it changes a rule, the SPEC is updated by the user's decision.
- **Pull request description:** summary, changes, decisions and how to test, as in the template.
- **Never commit** plans, notes, scratch files, chat transcripts, generated reports or local Claude Code files (`CLAUDE.local.md`, `.claude/settings.local.json`).

## Git, commits and pull requests

- Feature branches only (`<issue-number>-<short-name>`, e.g. `12-furigana-component`). **Never commit or push to `main`.**
- Conventional Commits in English: `<type>(<scope>): <summary>`, imperative, lower case, no trailing period, header (the whole first line) at most 72 characters. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `build`, `ci`, `perf`, `style`.
- Body only when the reason is not obvious: explain why, reference SPEC sections where relevant.
- Footer: `Refs #<issue>`; every commit made with Claude Code ends with the `Co-Authored-By: Claude …` trailer. Do not remove it. No `Claude-Session` trailer and no session links in commits or pull requests.
- Pull requests: create as **draft** with `git later gh pr create --draft`, fill `.github/pull_request_template.md`, title = Conventional Commit line, link the issue with `Closes #<issue>`, list the issue's acceptance criteria as checkboxes with the covering test. Keep the "Generated with Claude Code" note.
- **Never merge.** The user reviews, completes the pull request and squash-merges.
- **Publishing** goes through the maintainer's local tools: push with `git safepush` (same arguments as `git push`; plain `git push` is blocked), and run GitHub commands that create or change something (`gh pr create`, `gh issue comment`, …) as `git later gh …`. Both may collect the action and run it later in a batch. A message that it was queued is success: do not retry or work around it, do not wait for CI or the remote branch, tell the user and stop the workflow there.
- **Next story while a pull request is open:** independent stories branch off `origin/main` and can be pushed right away. A story that builds on the open one branches off that branch, and its pull request targets that branch (`--base <previous-branch>`). After the previous squash merge, run `git merge origin/main` (not rebase: force push is blocked) and push normally; GitHub retargets the pull request to `main` when the merged branch is deleted.

## Forbidden

- Deleting, skipping, commenting out or weakening tests to make them pass.
- Adding dependencies, frameworks or UI libraries without asking.
- Reading or writing files outside the repository.
- Committing content we are not allowed to distribute: copyrighted or unsuitably licensed learning material, third-party decks, worksheets or media. Freely licensed data only with source and licence (`data/`, `testdata/`).
- Committing personal data (real study data, profiles, exports) or secrets (API keys, tokens).
- Network access at runtime except for user-triggered features; sending profile or personal data to an AI provider.
- Rendering HTML from imported or AI-generated content.
- Accessing Dexie (or any storage) directly from UI components.
- Editing `docs/SPEC.md` without an explicit decision by the user.
- Merging pull requests or rewriting published history on `main`.

## Code style

- TypeScript strict; no `any` unless justified in a comment.
- Readability over cleverness: clear names, small functions and components, early returns.
- No dead code, no commented-out code, no TODOs without an issue reference.
- Comments explain why, not what.
- Pure functions in the domain wherever possible; side effects at the edges.
- Errors: expected failures (invalid import line, invalid AI response) are values, not exceptions; show them to the user with a clear reason.
- Prettier and ESLint decide formatting; do not argue with them in code.
