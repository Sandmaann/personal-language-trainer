import { AppDatabase, SCHEMA_VERSIONS, type SchemaVersion } from './database';

let counter = 0;

/** A fresh database for tests; IndexedDB comes from fake-indexeddb (tooling/vitest.setup.ts). */
export function createTestDatabase(
  name = `test-${String(++counter)}`,
  versions: readonly SchemaVersion[] = SCHEMA_VERSIONS,
): AppDatabase {
  return new AppDatabase(name, versions);
}
