# Milestone 5: Multiple choice

Read `CLAUDE.md` and `docs/SPEC.md` sections 8 and 10 before planning. Status is tracked in the GitHub milestone `M5 Multiple choice`.

## Goal

Exercise variant 2: multiple-choice tasks (including fill-in-the-gap with choices) in study sessions, imported from jlpt-prep question sets or created by the learner, based on a documented exercise format.

## Stories (one GitHub issue each)

- S3.6 Practise multiple choice
- S2.4 Import jlpt-prep question sets
- S3.7 Create multiple-choice exercises

## Scope

### Exercise format

- `docs/exercise-format.md` defines the format (`choice`, `ordering`, groups with shared text), able to represent imported jlpt-prep sets and prepared for later variants (`input`, `free`). Written so it also serves as instructions for an AI.

### Practising

- Task with optional gap and context text, 2–4 options in random order, furigana as help.
- Selection by touch or keys 1–4; "don't know" (0).
- Immediate feedback with the correct option and explanation.
- Automatic rating (correct → Good, wrong / don't know → Again, help → at most Hard), overridable.
- Log event stores the chosen option.
- Mixed with flashcards in study sessions.

### jlpt-prep import

- YAML sets: `choice` → multiple choice; furigana and IDs preserved; level and tags → categories.
- `ordering` stored as variant 4, not practised yet, with a hint in the preview.
- Groups with shared reading text kept; items with audio or images skipped with reason.
- Invalid items listed with file, line and reason.

### Creating exercises

- Manual form: task, options, correct option, explanation, categories, live furigana preview.
- Via AI (clipboard flow from milestone 6) once available; validation: exactly one correct option, no duplicate options.

## Out of scope

- Variants 3a, 3b, 4 as practice modes.
- Automatic vocabulary multiple choice generated from the inventory (later idea).
- Audio and image tasks.

## Acceptance criteria

- `docs/exercise-format.md` exists and is linked from the SPEC.
- A multiple-choice task can be answered by keyboard and touch; feedback and explanation appear.
- Ratings follow the rules and can be overridden; the chosen option is logged.
- Importing a jlpt-prep set twice creates no duplicates (matched by ID).
- Items with audio or images and invalid items are reported, the rest is imported.
- A manually created task with two correct options is rejected with a clear message.

## Assumptions

Agreed in the plan:

- (filled in during planning)

Found during the work:

- (filled in during implementation)

## To agree on in the plan

- Exercise format details and how it maps to entries and cards.
- Test data for the import: self-made, or freely licensed samples with attribution.
