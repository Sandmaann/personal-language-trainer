# 0011: Deleted and suspended entries as flags

- Status: Accepted
- Date: 2026-12-09
- Issue: #14

## Context

Learners can edit, delete and suspend an entry (SPEC §6, #14). The review log is append-only and must keep its events (SPEC §6); card state is a cache rebuilt from it. Backups and a later sync match records by stable ID. Deleting must not leave events that point nowhere without a trace, and suspending must keep the progress.

Options for deleting: remove the entry and its cards, or mark them. Options for suspending: per entry or per card (direction).

## Decision

- **Deleting marks the entry** with `deletedAt` (timestamp). Its cards stay unchanged; everything that lists entries or cards leaves out cards of a deleted entry. The review log keeps all events.
- **Suspending sets `suspended: true` on the entry** and stops all its cards; resuming sets it back and continues with the old progress. Per direction is not offered (cards stay an internal detail, SPEC §6; card types per entry follow in #54).
- **Both fields are optional** on the entry schema; missing means not deleted and not suspended, so existing data needs no migration.
- **Editing keeps cards and card state.** Only fields and categories change; the entry type cannot change, because the cards depend on it.
- **Rules in the domain:** `isDeletedEntry` for everything that lists entries (duplicate check, recent categories, read view); the session queue also leaves out suspended entries (`isStudiedEntry`). A suspended entry still counts as a duplicate, because the learner has it.
- **No hard delete for now.** Removing marked entries for good (and their cards and events) is a later cleanup, decided together with backup and sync.

## Consequences

- Deleted entries still take space and are read when building the queue; acceptable for hand-made data, see ADR 0010.
- Statistics later can still show history of deleted entries or leave it out deliberately.
- A deleted entry cannot be restored from the UI yet; the data allows it later.
- Sync can propagate a deletion as a normal update of the entry.
