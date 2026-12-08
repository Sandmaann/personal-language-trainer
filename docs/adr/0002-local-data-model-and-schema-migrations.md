# 0002: Local data model and schema migrations

- Status: Accepted
- Date: 2026-12-08
- Issue: #3

## Context

SPEC §6 requires a local data model that sync, accounts, media and more languages can extend without a rewrite: UUIDs, `user_id`, language pair and timestamps on every record, an append-only review log, schema versioning from the first version. SPEC §5 puts Dexie behind repository ports. Accounts do not exist yet, a server comes much later, and the record shapes chosen now end up in every installed database.

## Decision

- **Record envelope.** Every record has `id` (UUID), `userId`, `languagePair` (`{ source, target }`, BCP 47), `createdAt` and `updatedAt` (ISO 8601 strings). Field names are camelCase; a server maps them to snake_case at its boundary. Schemas are zod objects in `domain`, and the types are derived from them.
- **Local user.** `userId` is the constant `'local'`, defined only as `LOCAL_USER_ID` in `domain/record.ts` and passed to use cases as a dependency by the composition root. When accounts arrive, a schema migration rewrites `'local'` to the account id in every table.
- **IDs and time through ports.** `IdGenerator` and `Clock` are ports (`IdGenerator` adds to the initial list in SPEC §5), so the domain stays free of `crypto` and `Date.now()` and tests are deterministic.
- **Exercise variants as strings** (`'1'`, `'2'`, later `'3a'` …), matching the numbering in SPEC §8.
- **Schema versions as an append-only list** of steps (`version`, Dexie `stores`, optional `upgrade`) in `adapters/dexie/database.ts`. A released step is never changed. The app ships version 1.
- **Replaceability is proven by contract tests.** One suite per port in `adapters/contract-tests/` runs against the Dexie implementation (on fake-indexeddb) and the in-memory implementation.
- **The profile has a table but no repository** until a use case needs it (M4).

## Consequences

- Sync and accounts need no new base fields. The `'local'` rewrite is one known migration step.
- Every schema change needs a new version step with a migration test. Because released steps are frozen, mistakes are fixed forward.
- Records read from our own database are not re-validated. Imports and backups validate with the same zod schemas.
- String timestamps sort correctly only while all of them are UTC ISO strings from `Clock`; imports must normalise them.
- Contract tests double the storage test runtime, but a third implementation (e.g. HTTP) gets its tests for free.
