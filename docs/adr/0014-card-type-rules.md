# 0014: Card type rules and suspended cards

- Status: Accepted
- Date: 2026-12-18
- Issue: #54

## Context

Which card types (practice directions) an entry gets is not fixed (SPEC §6): defaults come from the language module and the learner's settings, per entry type and per category, can be changed per entry, and missing directions can be added later. Until now every entry got one card per card type of its entry type. Card state is a cache rebuilt from the append-only log (ADR 0009); entries are suspended or deleted with flags (ADR 0011).

Open questions were the precedence of the sources, where the rules are stored, and what happens to the card of a removed direction.

## Decision

- **Precedence: entry > category > setting per entry type > module.** The module marks card types with `createdByDefault` (missing means yes; every entry type needs at least one). The rules are pure domain functions (`domain/card-type-rules.ts`) and apply only when an entry is created; changing a rule does not touch existing entries.
- **Several categories add up.** An entry gets every direction that one of its categories asks for. Predictable, and the form shows the result before saving.
- **Rules store card type IDs per entry type** (`{ vocabulary: ['vocabulary-recognition'] }`). The default per entry type lives in the settings record (`cardTypeDefaults`), only where it differs from the module, so module updates still reach learners who never changed it. A category rule lives on the category record (`cardTypes`), so deleting or merging away a category takes its rule with it. IDs the module no longer knows are ignored; a rule left empty by that falls through to the next source.
- **Removing a direction suspends its card** (`suspended` on the card) instead of deleting it: state and log stay, and choosing the direction again resumes the same card with its progress. Only a direction the entry never had gets a new card. An entry keeps at least one direction.
- **Suspended cards never come up for study**, but their ratings today still keep their siblings out and count against the new-card limit, so suspending cannot be used to see two directions of an entry on one day.

## Consequences

- Both new fields are optional and not indexed: no schema migration.
- Statistics per entry (#55) have to decide whether suspended cards count; their history stays available.
- Export, import and sync carry the rules with settings and categories; a rule pointing at a card type a module dropped is harmless.
- Applying a changed rule to existing entries would be a separate, explicit action (not planned).
