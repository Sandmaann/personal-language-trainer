# Specification

This document is the **binding source for all decisions** and their rationale. It describes _what_ the app does and _why_; _how_ the code is organised lives in `docs/developers.md`. The exercise format is defined only in `docs/exercise-format.md` (milestone 5).

Changes start here: a decision is updated in this document first, then implemented. Agents do not edit this document on their own; they report deviations and wait for a decision.

Markers: **(draft)** = proposal, to be confirmed in the named milestone. **(decided in M*n*)** = settled during that milestone.

---

## 1. Purpose and context

A personal language learning app that complements an existing course, tutoring or textbook. Learners turn their own material (worksheets, vocabulary lists, sentences they want to be able to say) into cards and exercises, review them with spaced repetition and train actively. The app runs as an offline-capable PWA on phone and desktop. Japanese (German → Japanese) is the first language module; source and target language are configurable by design.

## 2. Goals and non-goals

**Goals**

- Learn what _you_ want to say: own sentences and situations are first-class content, not an add-on.
- Nothing twice: every import is matched against the learner's existing inventory.
- No review mountain: a learning rhythm the learner sets, gentle re-entry after breaks, backlog spread over several days.
- Offline first, privacy-friendly, fast on a phone.
- Language-neutral core; language specifics as modules.
- AI assistance that is checked, transparent and replaceable.

**Non-goals**

- An exam simulator. Exam-style tasks are one exercise variant among several.
- Shipping a course or curated content of our own.
- Placement tests. The level is a self-declared value used as context.
- Gamification that punishes (lost streaks, red warning counters).
- Romanisation (rōmaji) anywhere in the app.

## 3. Principles

1. **The learner decides.** Strictness and limits are settings with sensible defaults. The app recommends, it never blocks: exceeding a recommendation produces at most a hint. A value of 0 or "none" is valid.
2. **Privacy-friendly app.** No network access at runtime except for features the learner triggers (AI, later sync). No tracking, no ads. Error reports and telemetry, if ever added, are opt-in, off by default, and show what would be sent.
3. **Rights to content.** We hold no rights to learner content. Documents and texts are provided solely by the learner, who must ensure they may use them and send them to an AI provider. Originals are never stored; only entries the learner accepts in the preview are saved in the learner's own data. Content is never shared between users.
4. **What reaches an AI.** Only the input and the necessary learning context (level, language pair, module rules, a limited list of known words). No profile data, no names, no study history. The learner sees the full prompt before anything is sent.
5. **Repository content.** Only what we are allowed to distribute. Freely licensed data (e.g. CC BY, CC BY-SA) is allowed with source, licence text and attribution, kept separate from code. Never personal data or secrets.

## 4. Rejected alternatives (do not propose again)

| Alternative                                                              | Reason rejected                                                                          |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Svelte                                                                   | React chosen for ecosystem size and learning value                                       |
| React Native / Expo, Flutter                                             | Furigana needs `<ruby>`, which the web has built in; one web UI serves phone and desktop |
| Blazor WASM                                                              | Large download, small ecosystem                                                          |
| ASP.NET Core backend                                                     | Python is stronger for Japanese text analysis and AI tooling                             |
| Full-TypeScript backend (Hono, Drizzle)                                  | Weaker Japanese analysis tooling                                                         |
| SQLite-WASM for local storage                                            | Larger download and setup; Dexie is enough and replaceable behind repositories           |
| TanStack Router                                                          | Smaller community, different mental model; React Router is sufficient                    |
| DI container (InversifyJS, tsyringe)                                     | Unidiomatic in TS/React, small dependency graph; manual composition root                 |
| Generic repository, CQRS / event-sourcing frameworks                     | Overhead without benefit at this size                                                    |
| Global state library before it is needed                                 | Repository hooks with change subscriptions cover the MVP                                 |
| Placement test                                                           | Contradicts self-composed learning; level is self-declared                               |
| Rōmaji display                                                           | Learners use the system IME; kana only as an optional starter stage                      |
| Sync engines (PowerSync, ElectricSQL, Jazz), BaaS (Supabase, PocketBase) | Too much for this app; less control                                                      |
| Wadoku dictionary data                                                   | No clear data licence found; German glosses from JMdict instead                          |
| Licences MIT, FSL, PolyForm Noncommercial                                | AGPL-3.0 chosen                                                                          |
| Personal-data detection in AI input (MVP)                                | Not needed when no profile data is sent; revisit later if required                       |

## 5. Architecture

- **App:** TypeScript (strict), React, Vite, installable PWA, fully functional offline.
- **Layers:** `domain` (plain TypeScript, business rules) ← `application` (use cases, ports) ← `adapters` (Dexie, in-memory, AI clipboard, later HTTP) and `ui` (React). Dependencies point inward only.
- **Use cases as API:** serialisable input/output with zod schemas. Any use case can later move behind an HTTP endpoint by swapping its adapter; the UI does not change.
- **Ports (initial):** `EntryRepository`, `CardRepository`, `ReviewLog`, `CategoryRepository`, `SettingsRepository`, `AiGateway`, `Clock`. Methods are added only when a use case needs them.
- **Composition root:** `main.tsx` wires adapters into use cases; React receives them via context. No DI container.
- **Storage:** Dexie (IndexedDB) behind repositories; an in-memory implementation is used in tests and proves replaceability. Components never touch Dexie; repositories expose change subscriptions consumed by small hooks.
- **Routing:** React Router in SPA mode. URL parameters validated with zod.
- **Language modules:** `modules/<lang>/` as JSON (card types, reveal stages, system categories, AI rules, prompt templates); language-specific code stays inside the module.
- **Repository layout:** single npm package at the repository root (tooling, configs, git hooks); app sources in `app/`, language modules in `modules/`, test data in `testdata/`; `server/` added with the server milestone. No monorepo tooling before then. See ADR 0001.
- **Server (later, not in the MVP):** Python, FastAPI, Pydantic, PostgreSQL. Same layering (endpoints → services → domain; adapters for database, AI providers, Japanese analysis). Real endpoints only for what needs a server: AI gateway, Japanese analysis, document scanning, sync, Anki review-history import. OpenAPI → generated TypeScript types.

## 6. Data model (overview)

- **Entry:** the learning content (word, sentence, kanji, grammar point, exercise). Fields from the language module; media fields (audio, image, video) exist from the start and stay empty in the MVP.
- **Card:** one practice direction of an entry (e.g. vocabulary JP→DE and DE→JP). Each card has an **exercise variant** (see section 8). Which card types an entry gets is not fixed: defaults per entry type and category come from the language module and the learner's settings, can be changed per entry, and missing directions can be added later. Cards are an internal detail: progress and statistics are shown per entry, combining its cards; details per direction only on request.
- **Review log:** append-only events with schema version per event, except that the learner can undo ratings of the current session: undo deletes the event, and the card state is rebuilt from the remaining log. Event types at least `rating` and `refresh` (re-entry, does not affect scheduling). Multiple-choice events store the chosen option.
- **Card state:** derived from the log and cached; must be fully rebuildable from the log (tested).
- **Category:** group + value (`Level: N4`, `Topic: Doctor`, `Course: Lesson 12`) or value only. One level, no hierarchy (optional parent field reserved, unused). System categories come from the language module and cannot be deleted; own categories are free. Entries have any number of categories; cards inherit them.
- **Provenance** on every entry: manual / import / AI, with source, date, prompt version and licence where applicable.
- **Every record:** UUID, `user_id` (fixed local value until accounts exist), language pair, `created_at`, `updated_at`.
- **Schema versioning and migrations** for local storage from the first version.
- **Persistence and backup:** export/import of all data as one file (JSON, optionally zipped) with schema version; import into a filled app matches by UUID and never overwrites silently.

## 7. Furigana

- Notation `漢字[かんじ]`, reading attached to the kanji only (`食[た]べる`), `\[` escapes a literal bracket.
- Parser ported from [jlpt-prep](https://github.com/djlauk/jlpt-prep) (MIT, copyright notice kept) together with its tests.
- Rendering only via React elements (`<ruby>`, `<rt>`), never via HTML strings. Invalid notation falls back to plain text, never crashes.
- Furigana can be shown or hidden; this is the basis for reveal stages.
- Furigana by level: a setting chooses always on, always off or by level; by level, each level of the language module is switched on or off (default on). An entry can override the rule. Hidden furigana are shown on tap; on a card this counts as a help stage.

## 8. Exercise variants

| #   | Variant                   | Checked by | MVP | Notes                                                                                                                                 |
| --- | ------------------------- | ---------- | --- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Free flashcard            | learner    | yes | Question → optional reveal stages (furigana, hint) → flip → self-rating                                                               |
| 2   | Multiple choice           | app        | yes | 2–4 options, one correct; covers fill-in-the-gap with choices (e.g. particles)                                                        |
| 3a  | Free input, single answer | app        | no  | Word, ending or particle without choices; list of accepted answers, input normalised; settings: accept kana for kanji, typo tolerance |
| 3b  | Free input, open          | AI         | no  | Multiple valid answers; AI judgement with confidence (high/medium/low) and quality checks                                             |
| 4   | Sentence ordering         | app        | no  | Arrange parts, alternative orders allowed; tap before drag                                                                            |

- Rating for app-checked variants is automatic (correct → Good, wrong or "don't know" → Again, help used → at most Hard) and can be overridden by the learner (e.g. typo, misclick).
- "Don't know" is a separate answer, distinct from "wrong".
- One entry can be practised through several variants.
- Exercise format covers `choice`, `ordering` and groups with shared text, extended for `input` (3a) and `free` (3b); it must be able to represent imported jlpt-prep question sets. **(draft, defined in M5 in `docs/exercise-format.md`)**

## 9. Study session, scheduling and learning rhythm

- **Scheduling:** ts-fsrs, computed only in the app.
- **Self-rating:** Again · Hard · Good · Easy (keys 1–4); "don't know" (key 0) counts as Again and is stored separately. Using a reveal stage limits the rating to at most Hard.
- **Session:** due reviews first, then new cards (new cards per study day configurable). Flashcards and multiple choice mixed. "Again" cards return in the same session. Sibling cards of the same entry not on the same day. A session can end at any time without losing progress; summary at the end.
- **Learning rhythm** (a recommendation, never a duty): _study days per week_ (1–7) and _amount per study day_, set independently; "no recommendation" is valid. A day counts as a study day when the amount is reached; a week is complete when the chosen number of study days is reached. Week starts on Monday (setting). The rhythm cannot be changed inside a session.
- **Re-entry:** after ≥ X days without a session (default 3), the start page offers a short refresh of recently learned cards (default: last 7 study days, max. 30) with "knew it / didn't know". Refresh events do not affect scheduling; "didn't know" marks a card as priority.
- **Backlog:** if more cards are due than a cap (default 2 × amount per study day), the rest is spread over the following study days: priority cards first, then lowest retrievability. New cards pause while a backlog exists. Shown neutrally, never as a red counter.
- **(draft, after the MVP)** Scheduling adapted to the rhythm (due cards from non-study days distributed sensibly) and a non-blocking hint when a quota is exceeded.

## 10. Import and preview

- **"Extract" principle for every import:** read everything relevant → show what would be created, grouped as _new / already present / uncertain or invalid_ → learner selects and edits → save only after confirmation → record provenance.
- **Never block on errors:** invalid lines or entries are skipped and listed with file, line and reason; the rest is imported.
- **Categories on import:** "categories for all" plus per entry; pre-filled where known (level, Anki tags, jlpt-prep tags, AI suggestions marked as suggestions).
- **Known / learn:** imported entries can be marked as known (long interval, occasional control review) or to learn (new card).
- **Sources in the MVP:**
  - JLPT N5/N4 lists from freely licensed sources (Waller lists CC BY; JMdict/KANJIDIC CC BY-SA) built by a reproducible script; derived data in `data/` under its own licence with attribution. The EDRDG licence requires regular data updates, so the build must be repeatable.
  - Anki notes exported as text (TSV), with column mapping saved as a template; Anki tags become categories. Review history is not imported in the MVP.
  - jlpt-prep question sets (YAML): `choice` → multiple choice; `ordering` stored for later; groups with shared text kept; items with audio or images skipped with a reason. IDs preserved.
- The preview is one reusable component used by all imports and AI results.

## 11. AI integration

- **MVP without a server:** the app builds a prompt, the learner pastes it into an AI assistant and pastes the JSON answer back (variant A). Optional own API key stored only on the device, for personal use (variant B, low priority). **The app itself sends nothing in variant A.**
- **Input checks:** not empty, length limit (setting), control characters removed.
- **Prompt:** versioned templates in the module (`modules/<lang>/prompts/`), not editable by the learner. Contains the input, level, language pair, module rules (e.g. furigana for vocabulary above the learner's level, no rōmaji), at most one matching situation keyword and a limited list of known words. Learner input sits in a clearly delimited block with the instruction to treat it as learning content only (prompt-injection protection). The required JSON schema is part of the prompt. The full prompt is shown before copying.
- **Response checks:** JSON may be wrapped in text or a code block; strict zod validation; limits on size, number of entries and field length; furigana notation checked; content rendered as text only, URLs not clickable. Invalid → clear message, nothing saved.
- **Results** always go through the preview (section 10) with inventory matching; nothing is saved without confirmation. Provenance records date and prompt version.
- **"More of this":** request further example sentences or multiple-choice exercises for an entry, same checks and preview; new entries inherit categories.
- **Later (server):** provider-independent AI layer, server-side key, per-user limits, no content logs, providers that do not train on the data, second-opinion check and machine checks (fugashi/Sudachi, JMdict), test collection including security cases.

## 12. Interaction and presentation

**Language**

- UI strings from `de` and `en` files, English fallback, switchable in settings.
- Japanese text marked with `lang="ja"`.

**Keyboard**

| Function                        | Key           |
| ------------------------------- | ------------- |
| Next reveal stage               | Space         |
| Flip card                       | Enter         |
| Show furigana                   | F             |
| Extras 1 / 2 / 3 (after flip)   | E / R / T     |
| Rate Again / Hard / Good / Easy | 1 / 2 / 3 / 4 |
| Choose multiple-choice option   | 1–4           |
| Don't know                      | 0             |
| Undo last rating                | Z             |

Shortcuts are visible in the UI; every action is also reachable by touch.

**Presentation**

- Colours, spacing and typography via CSS variables; light/dark following the system and switchable manually.
- UI font PT Sans, Japanese font Klee One, decorative font Yuji Syuku (app mark); all OFL, bundled; system fonts as fallback; fonts defined in one place.
- Responsive: phone portrait, tablet, desktop.
- Accessible base components: visible focus, ARIA roles, keyboard operable.
- Settings pages "Privacy" (what stays local, what may be sent when) and "Sources & licences" (attribution for data and fonts, AGPL notice with link to the source code).

## 13. Quality and process

- **Tests:** domain and use cases with Vitest (use cases against in-memory adapters); component tests for important building blocks; Playwright for end-to-end flows later. Acceptance criteria become automated tests where sensible.
- **Coverage:** threshold enforced in CI for `domain` and `application` (≥ 90 %). No blanket quota for the UI.
- **Mutation testing:** StrykerJS with the Vitest runner on `domain` and `application` from milestone 2. Run locally and incrementally in CI for changed files; mutation score target 70–80 %, reported first, enforced later. ESLint rule against tests without assertions from milestone 1.
- **CI (GitHub Actions):** typecheck, lint, tests and coverage on every push and pull request; secret scanning.
- **Git:** feature branches, protected `main`, pull requests with green CI, squash merge by the maintainer only.
- **Tooling for Claude Code (committed):** `.claude/settings.json` (allowed and denied commands, formatting hook), skills `/plan-story` and `/draft-pr`, read-only `reviewer` subagent. Git hooks (husky, lint-staged, commitlint) enforce formatting and the commit format for everyone.
- **Commits:** Conventional Commits (see `CLAUDE.md`), issue reference, AI co-author trailer when applicable.
- **AI transparency:** contributions made with Claude Code are marked consistently (commit trailer, pull request note).
- **Definition of done:** acceptance criteria covered by tests · `npm run check` green · works offline, checked on phone and desktop · keyboard and light/dark checked, no hard-coded UI text · no new network access, no untrusted HTML rendered · no content we may not distribute, no personal data, no secrets · docs/SPEC updated if a decision changed.
- **Milestones** (scope in `docs/milestones/`, status in GitHub):
  1. Scaffold
  2. Cards and review
  3. Everyday use
  4. Starter content and backup
  5. Multiple choice
  6. Own sentences with AI
  7. Re-entry and topics

  After milestone 7: four weeks of real use as the MVP test.

## 14. Documentation

- `README.md`: purpose, screenshots, getting started, architecture overview, licence.
- `CLAUDE.md`: working rules for Claude Code.
- `docs/SPEC.md`: this document.
- `docs/milestones/`: scope, out of scope, acceptance criteria, assumptions per milestone.
- Not in the repository: plans (posted as issue comments), notes, chat transcripts, local Claude Code files.
- `docs/developers.md`: code structure, local development, testing (from M1).
- `docs/adr/`: architecture decision records for significant decisions (context, decision, consequences).
- `docs/exercise-format.md`: exercise format (from M5).
- `docs/data-sources.md`: sources and licences of bundled data (from M4).
- `LICENSE` (AGPL-3.0); licence files for `data/` and bundled fonts.

## 15. Deferred (do not implement now)

- Python server: accounts, AI gateway, Japanese analysis, sync, Anki review-history import.
- Exercise variants 3a, 3b and 4; free-text exercises; situation role-play; topic chat partner with push messages.
- Document and worksheet scanning (with rights confirmation, originals not stored).
- Handwriting input pad; audio, TTS and reading texts.
- Daily suggestion by AI, streaks, statistics beyond category overview.
- Scheduling adapted to the learning rhythm; quota hints.
- Error reports (opt-in); class mode for teachers; billing and limits; app-store builds.
- Hosting decision (static host for the MVP, server hosting later).
