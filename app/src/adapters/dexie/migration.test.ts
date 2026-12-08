import { describe, expect, it } from 'vitest';
import { makeEntry, makeSettings } from '../contract-tests/fixtures';
import { SCHEMA_VERSIONS, type SchemaVersion } from './database';
import { createTestDatabase } from './test-database';

/**
 * Example step for the test only: the app ships version 1. It adds an index and fills a
 * new field on existing entries, the two things real migrations will do.
 */
const exampleVersion2: SchemaVersion = {
  version: 2,
  stores: { entries: 'id, *categoryIds, archived' },
  upgrade: (transaction) =>
    transaction
      .table('entries')
      .toCollection()
      .modify((entry: Record<string, unknown>) => {
        entry.archived = 0;
      }),
};

describe('schema migration', () => {
  it('upgrades a version 1 database to version 2 without losing data', async () => {
    const name = 'migration-v1-to-v2';
    const v1 = createTestDatabase(name, SCHEMA_VERSIONS);
    const entry = makeEntry(1);
    const settings = makeSettings(2, { theme: 'dark' });
    await v1.entries.add(entry);
    await v1.settings.add(settings);
    expect(v1.verno).toBe(1);
    v1.close();

    const v2 = createTestDatabase(name, [...SCHEMA_VERSIONS, exampleVersion2]);
    await v2.open();

    expect(v2.verno).toBe(2);
    expect(await v2.entries.get(entry.id)).toEqual({ ...entry, archived: 0 });
    expect(await v2.table('entries').where('archived').equals(0).primaryKeys()).toEqual([entry.id]);
    expect(await v2.settings.get(settings.userId)).toEqual(settings);
    v2.close();
  });

  it('starts a new installation directly at the latest version', async () => {
    const db = createTestDatabase('migration-fresh', [...SCHEMA_VERSIONS, exampleVersion2]);
    await db.open();
    await db.entries.add(makeEntry(1));

    expect(db.verno).toBe(2);
    expect(await db.entries.count()).toBe(1);
    db.close();
  });
});
