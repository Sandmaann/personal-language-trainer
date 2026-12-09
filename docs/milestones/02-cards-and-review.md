# Milestone 2: Cards and review

Read `CLAUDE.md` and `docs/SPEC.md` sections 6, 7, 8 and 9 before planning. Status is tracked in the GitHub milestone `M2 Cards and review`.

## Goal

The first learnable cards: Japanese card types from the language module, furigana rendering, reveal stages and self-rating scheduled with FSRS, verified by unit, component and mutation tests.

## Stories (one GitHub issue each)

- S3.1 Japanese language module with card types
- S3.2 Furigana display
- S3.3 Learning a card with reveal stages
- S3.4 Rating and scheduling a card (FSRS)
- S0.7 Mutation testing

## Scope

### Language module

- `modules/ja/` defines card types with fields and reveal stages: vocabulary JP→DE, vocabulary DE→JP, sentence JP→DE, kanji.
- Creating an entry creates all configured cards.
- The module provides the system categories (levels N5–N1, parts of speech).
- The core contains no Japanese-specific logic.

### Furigana

- Parser ported from [jlpt-prep](https://github.com/djlauk/jlpt-prep) with its tests and copyright notice (MIT).
- `FuriganaText` component rendering `<ruby>` via React elements; show/hide; invalid notation shown as text.

### Learning a card

- Stage 0 shows the question; "help" reveals the next stage, "flip" jumps to the answer.
- Number of used help stages is recorded.
- Keyboard: Space = next stage, Enter = flip.

### Rating and scheduling

- Again · Hard · Good · Easy (1–4), "don't know" (0) stored separately.
- Help used → at most Hard.
- ts-fsrs computes the next due date; each rating appends a log event (time, rating, stages used, answer duration).
- Card state can be rebuilt completely from the log.

### Quality

- StrykerJS with the Vitest runner on `domain` and `application`; `npm run test:mutation`; incremental run in CI for changed files.

## Out of scope

- Study session with queues (milestone 3).
- Entry forms and editing (milestone 3).
- Multiple choice (milestone 5).
- Test data beyond a small, self-made set in `testdata/`.

## Acceptance criteria

- Creating a vocabulary entry produces two cards, a kanji entry one card, as configured in the module.
- Furigana parser tests from jlpt-prep pass; invalid notation never throws.
- Reveal stages follow the card type; help and flip work by keyboard and touch.
- After using help, Good and Easy are not selectable.
- A rating schedules the card via ts-fsrs and appends exactly one log event.
- Rebuilding card state from the log yields the stored state (test).
- `npm run test:mutation` runs; the mutation score for `domain` is reported.

## Assumptions

Agreed in the plan:

- #7: Mutation score target high 80 %, low 70 %, reported only (no `break` threshold); enforcing it is a later issue. CI runs Stryker's incremental mode with the incremental file kept in the Actions cache. No TypeScript checker unless type-invalid mutants distort the results.
- #8: The language module is JSON validated by a zod schema in `domain` (ADR 0007): entry types with fields, card types with stages (question → help* → answer → extra*), system categories with fixed UUIDs. Labels as `{ en, de }` in the module, English as fallback.
- #8: Entries store `entryType`, cards `cardType` (module IDs). Cards copy no fields; stages live only in the module. No migration, because no entries or cards can exist yet.
- #8: Fields: vocabulary word*, meaning*, hint, notes, example; sentence sentence*, translation*, explanation; kanji character*, meaning*, on readings, kun readings, example words (* required). (hints changed in #10, see below)
- #8: System categories: levels N5–N1 and 12 parts of speech; stored with English names, synced at app start (missing ones created, existing ones unchanged).
- #8: Entry and cards are saved one after another, without a shared transaction. Empty help stages are skipped in #10. Module code extensions are decided in #9.
- #9: The furigana parser (ported from jlpt-prep, MIT) lives in `modules/ja/` as the first module code extension (ADR 0008; extensions are optional with a neutral fallback, so a module without special rules is JSON only); the core only knows neutral ruby segments. The UI gets the parser through `AppServices`.
- #9: Hidden furigana keep their space (`<rt>` invisible and `aria-hidden`), so the text does not jump when a help stage reveals them. Only `parseFurigana` and `isKanji` are ported; `stripFurigana` and `furiganaReading` follow with #13.
- #10: Reveal logic is a pure state machine in `domain/card-reveal.ts`. Visible fields accumulate (each field once; furigana on as soon as a revealed stage shows them). Stages that add nothing (empty fields, furigana for text without readings) are skipped; whether text has readings comes in as a function (`parseRubyText`), so the domain stays language-neutral.
- #10: After flipping, answer is shown; each extra stage has its own optional button and key (default `E`, `R`, `T`; Space reveals the next extra). Extras do not count as help. Digits stay reserved for rating.
- #10: Module schema additions (ADR 0007, no migration): optional stage `label` (required for extras, used as button text) and field `language: 'target' | 'source'` (furigana only on target fields).
- #10: Key bindings are central in `domain/key-bindings.ts` (named actions, defaults from SPEC §12, validated: no duplicates). Settings get optional `keyBindings` overrides merged with the defaults; components get them as a prop from `useKeyBindings()`. A settings page to change them is #58 (M3).
- #10: Cards are shown on a dev-only page `/dev/card` with a small self-made sample set in `testdata/`. Rating, answer duration and the log follow with #11.
- #11: ts-fsrs 6 with its defaults (model FSRS-7, desired retention 0.9, deterministic fuzz), configured in one place in `domain/scheduling.ts`; settings for it come later. The scheduler is created in the background at start (ADR 0009); only rating waits for it, and a failure is the error value `scheduler-unavailable` with a clear message. Loading ts-fsrs lazily with the learning views is an option for M3 (#43).
- #11: Card state is a rebuildable cache in its own Dexie table `cardStates` (key `cardId`, index `due`; schema version 2), not fields on the card. `rateCard` appends the event first, then saves the state; a missing state, or one that does not match the log, is rebuilt from it. Refresh events do not affect scheduling.
- #11: "Help used → at most Hard" is a domain rule (`allowedRatings`), enforced by the use case as an error value and by the UI. Rating events gain `helpStagesUsed` and `answerDurationMs` (measured by the UI from showing the card to rating, capped at one hour); event schema version stays 1 because nothing wrote events yet. "Don't know" only after flipping, stored as `again` with `dontKnow: true`.
- #11: The dev page shows the computed next due date without storing anything.

Found during the work:

- #7: First full run: mutation score 93 % (`domain` 92 %, `application` 100 %), about three minutes locally. Limiting the runner to `app/src` saved no time, so the `tooling/` tests stay in. Stryker pulls in `minimatch` with a moderate advisory (no fix yet); dev dependency only.
- #8: `modules/` is part of `tsconfig.app.json` (with `resolveJsonModule`), so the module test type-checks against the domain schema. Linting forbids non-null assertions; tests use the `at()` helper in `domain/testing/`.
- #8: The module schema also requires the question and answer stage to show a required field, so no card can have an empty front or back. `main.tsx` checks that the module's language matches the target language.
- #9: `modules/` moved from `tsconfig.app.json` to `tsconfig.domain.json`; the layer rule now also covers module code (imports only `modules` and `domain`, no React or Dexie). `/dev/components` shows `FuriganaText` with a show/hide toggle.
- #10: The UI gets the language module as plain data through `AppServices.languageModule`, since UI code may not import modules. Only `ui/dev/` may import `testdata/` (lint rule). Flipping shows the help stages not yet revealed as well; only those revealed before count as used. Key bindings already include the rating actions (`1`–`4`, `0`) for #11.
- #10 (after the user's first test): furigana are a help of their own with a button and key `F` instead of a help stage; showing them counts as one help stage. The furigana-only help stages of vocabulary JP→DE and sentence JP→DE were removed; `furigana: true` on a stage now means "visible in this stage anyway". Flipping shows all readings for free. Inside the card its keys win over a focused card button, and a new card takes the focus, so Enter flips after "Next card". Kanji cards show the character without a reading on purpose; readings are the extra "Readings".
- #10 (decided by the user): every card type has a free, optional hint as its help stage, so the learner decides per entry what helps (e.g. a kanji reading or a mnemonic). Vocabulary has one hint per direction (`hint-recognition`, `hint-production`; replaces `hint` from #8, no data existed yet); sentence and kanji have `hint`. Hints are marked as target-language text (`lang="ja"`, no furigana), because they often hold readings (SPEC §12); German words in a hint are then marked Japanese too, which the user accepted. Notes and explanations stay source-language text.
- #8 (open for later): system category UUIDs are shared across language pairs, so a second source language (e.g. en→ja) needs its own handling in `syncSystemCategories`. `createEntry` does not yet check that category IDs exist, and fields have no size limit; both are needed once imports or AI write entries.
- #11: ts-fsrs 6 creates its scheduler asynchronously and returns `Date` fields, so `domain/scheduling.ts` maps to a plain `CardState`; ts-fsrs is on the approved runtime dependency list after a check for network calls. Creating it takes about 25 ms on a desktop.
- #11: The production bundle is about 627 kB minified (194 kB gzip) with ts-fsrs; loading ts-fsrs only with the learning views is an option for #43 (M3).
- #11: Nothing in the app rates for real yet; `rateCard` is wired once the study session exists (M3). A user-facing message for `scheduler-unavailable` comes with it.

## To agree on in the plan

- ~~Shape of the language module JSON~~ decided in #8 (ADR 0007); ~~how module code extensions are registered~~ decided in #9 (ADR 0008).
- FSRS parameters (defaults vs. configurable) and desired retention.
- ~~Mutation score target and whether CI reports or enforces it.~~ Decided in #7 (see Assumptions).
