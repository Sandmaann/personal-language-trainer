# Milestone 3: Everyday use

Read `CLAUDE.md` and `docs/SPEC.md` sections 6 and 9 before planning. Status is tracked in the GitHub milestone `M3 Everyday use`.

## Goal

The app is usable every day: start a session with due and new cards, create and edit own entries, organise them with categories and see what is due today.

## Stories (one GitHub issue each)

- S3.5 Study session
- S4.1 Create an entry manually
- S4.2 Edit and delete an entry
- S9.1 Manage and assign categories
- S6.1 Start page: today and this week

## Scope

### Study session

- Due reviews first, then new cards (new cards per study day in settings).
- "Again" cards return in the same session; sibling cards not on the same day.
- End at any time without losing progress; short summary (count, success rate).

### Entries

- Forms per entry type with fields from the language module, live furigana preview.
- Duplicate warning (same word and reading) with a link to the existing entry.
- Edit all fields, also directly from the learning view; card progress is kept.
- Delete only after confirmation; log events are kept. "Suspend" as an alternative to deleting.

### Categories

- Category picker with search; create `Group: value` or `value` inline.
- Management page: rename, merge, delete (with count of affected entries); system categories can be hidden but not deleted.
- System categories translated; own categories as entered.

### Start page

- Due cards, new cards today, done today; large "start learning" button; shortcut "add own sentence".
- Placeholder for learning-rhythm progress (filled in milestone 6).

## Out of scope

- Search and filter list (milestone 7).
- Category-based sessions (milestone 7).
- Imports and profile wizard (milestone 4).

## Acceptance criteria

- A session shows due cards before new cards and repeats "Again" cards until rated otherwise.
- Sibling cards of one entry never appear on the same day.
- Ending a session early keeps all ratings made so far.
- Creating an entry creates its cards; a duplicate triggers the warning.
- Editing an entry keeps its card progress; deleting keeps its log events.
- Categories can be created, assigned, renamed, merged and deleted as specified.
- The start page counts match the data (test with in-memory adapters).

## Assumptions

Agreed in the plan:

- (filled in during planning)

Found during the work:

- (filled in during implementation)

## To agree on in the plan

- Page structure and routes.
- Default number of new cards per study day.
- How deleted entries and orphaned log events are represented.
