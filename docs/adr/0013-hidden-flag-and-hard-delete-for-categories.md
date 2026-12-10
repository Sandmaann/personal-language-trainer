# 0013: Hidden flag and hard delete for categories

- Status: Accepted
- Date: 2026-12-10
- Issue: #16

## Context

Learners manage categories (SPEC §6, #16): own categories can be renamed, merged and deleted; system categories from the language module cannot be deleted but can be hidden. Entries keep their categories as a list of IDs (`categoryIds`, multi-entry index). No review event refers to a category. Backups and a later sync match records by stable ID.

Options for hiding: a flag on the category, or a list of hidden IDs in the settings. Options for deleting: remove the record, or mark it like entries (ADR 0011).

## Decision

- **Hidden is an optional flag on the category** (`hidden: true`), only for system categories; showing one again removes the flag. It is not indexed, so existing data needs no migration. A hidden category stays on its entries and is shown there; only the picker leaves it out (unless the entry already has it).
- **Deleting an own category removes the record** (`CategoryRepository.remove`). First the ID is removed from every entry, including suspended and deleted ones, so no entry points to a missing category. Merging works the same way: the entries get the target, then the source is removed.
- **Entries change before the category goes.** An interruption leaves a category with fewer entries, never entries with a dangling ID.
- **Only own categories** can be renamed, merged away or deleted. System categories keep the module's translated names and fixed IDs (ADR 0007); they can be a merge target.

## Consequences

- The flag travels with the category in export and sync; hiding is part of the learner's data, not of one device's settings.
- A deleted category cannot be restored; its entries no longer show it. Acceptable, because categories carry no history.
- Import and sync must not bring a deleted category back silently. Without a tombstone, an older backup or device still has it; the import preview (SPEC §6, §10) has to show it as new. Decided with sync.
- Deleting or merging rewrites every affected entry (`updatedAt` changes), which a later sync sees as normal updates.
