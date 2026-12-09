# 0007: Language modules as validated JSON

- Status: Accepted
- Date: 2026-12-09
- Issue: #8

## Context

SPEC §5 puts language specifics into `modules/<lang>/` as JSON (card types, reveal stages, system categories); the core may contain no Japanese-specific logic. Japanese is the first module, others may follow. Entries and cards must know which type they are, system categories need stable IDs because imports match by ID, and their names must be shown in German and English. Options considered: TypeScript modules with code instead of JSON, labels in the app's i18n files, copying stage definitions onto each card.

## Decision

- **JSON, validated by a zod schema in `domain`.** A module defines `entryTypes` (fields with ID, label, required, furigana), `cardTypes` (entry type, exercise variant, stages `question → help* → answer → extra*`, each listing fields and whether furigana are shown) and `systemCategories`. The composition root loads the module for the target language and validates it at start; an invalid module is a programming error and stops the app. Only `main.tsx` imports modules.
- **Type IDs in the data model, content only in the entry.** An entry stores `entryType`, a card `cardType`, both module IDs. Cards copy no fields, and stages are not stored: they are looked up in the module when a card is shown.
- **Labels in the module** as `{ en, de }`, English required as the fallback. The app's i18n files stay free of language-specific text.
- **System categories with fixed UUIDs** in the module. A use case creates missing ones at start and leaves existing ones unchanged; they are stored with their English names.
- **Code extensions only when needed.** A module is configuration for now; how code that belongs to a language (such as the furigana parser) is registered is decided with the first case (#9).

## Consequences

- Changing a module (new extra stage, new label) applies to all existing cards without a migration. Removing or renaming a field, card type or category ID does not: it needs a data migration, so module IDs are treated like stable IDs.
- A new language means a new JSON file plus its entry in the composition root, no change to domain or application.
- Rules JSON cannot express (for example conditional stages) need the code-extension decision first.
- The module is part of the bundle; a large module (example sentences, dictionaries) does not belong in it but in imported data (milestone 4).
