# Milestone 4: Starter content and backup

Read `CLAUDE.md` and `docs/SPEC.md` sections 3, 6 and 10 before planning. Status is tracked in the GitHub milestone `M4 Starter content and backup`.

## Goal

The learner does not start from zero: a short profile, JLPT N5/N4 lists from freely licensed sources, Anki notes, categories on import, and a complete backup.

## Stories (one GitHub issue each)

- S1.1 Quick profile
- S2.1 Import JLPT lists
- S2.2 Mark as known or to learn
- S2.3 Import Anki notes
- S9.2 Assign categories on import
- S7.1 Export and import as backup

## Scope

### Profile

- First-start wizard: source and target language (MVP: de→ja), self-declared level, situations, course or textbook, goal, learning rhythm (or none). Skippable with defaults.
- Profile data stays local.

### JLPT lists

- Reproducible build script creating the N5/N4 lists from freely licensed sources (Waller lists, JMdict); output in `data/` with licence and attribution; documented in `docs/data-sources.md`.
- Import with word, reading (furigana notation), German meaning, level, part of speech; duplicates skipped; invalid lines listed with reason.
- System category `Level: N5` / `Level: N4` assigned automatically.

### Known / learn

- Choose per import: all known, all to learn, or per entry; known entries scheduled with a long interval; changeable later.

### Anki notes

- Text export (TSV): column mapping saved as a template; preview with new / present / invalid.
- Anki tags become categories (`A::B` → group `A`, value `B`; deeper levels joined as `B › C`).
- Anki reading notation converted where unambiguous, otherwise marked; HTML in fields shown as text or stripped.

### Shared import preview

- Reusable preview component ("extract" principle) with "categories for all" and per entry.

### Backup

- Export of all data (profile, entries, cards, categories, log, settings, schema version) as one file.
- Import into an empty app restores everything; import into a filled app matches by UUID and asks on conflicts.

## Out of scope

- Anki review history (server milestone).
- jlpt-prep question sets (milestone 5).
- AI results in the preview (milestone 6).
- Backup reminder (optional, can follow later).

## Acceptance criteria

- Wizard can be completed or skipped; settings show the saved values.
- The build script is repeatable and produces identical output for identical sources.
- Importing the same list twice creates no duplicates; invalid lines are reported with reason.
- Known entries are scheduled with a long interval; entries to learn appear as new cards.
- Anki import with a saved mapping works for a second export of the same deck; tags appear as categories.
- Export followed by import into an empty app yields identical data (test).
- No third-party learning content without a suitable licence is committed; test decks are self-made.

## Assumptions

Agreed in the plan:

- (filled in during planning)

Found during the work:

- (filled in during implementation)

## To agree on in the plan

- Exact sources and licence texts for the JLPT lists; handling of entries without German gloss (AI translation marked "unchecked" or English fallback).
- File format of the list (JSON schema) and of the backup.
- Where the build script lives (Python under `tools/` or Node).
