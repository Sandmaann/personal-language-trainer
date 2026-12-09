import { describe, expect, it } from 'vitest';
import { makeCard, makeEntry, makeRatingEvent, makeSettings } from '../contract-tests/fixtures';
import { SCHEMA_VERSIONS, type SchemaVersion } from './database';
import { createTestDatabase } from './test-database';

const LATEST = SCHEMA_VERSIONS.length;
const VERSION_1 = SCHEMA_VERSIONS.slice(0, 1);

/**
 * Example step for the test only, after the latest shipped version. It adds an index and
 * fills a new field on existing entries, the two things real migrations will do.
 */
const exampleNextVersion: SchemaVersion = {
  version: LATEST + 1,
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
  it('upgrades version 1 to 2 with an empty card state cache, keeping all data', async () => {
    const name = 'migration-v1-to-v2-card-states';
    const v1 = createTestDatabase(name, VERSION_1);
    const card = makeCard(1);
    const event = makeRatingEvent(2, { cardId: card.id });
    await v1.cards.add(card);
    await v1.reviewEvents.add(event);
    v1.close();

    const v2 = createTestDatabase(name, SCHEMA_VERSIONS.slice(0, 2));
    await v2.open();

    expect(v2.verno).toBe(2);
    expect(await v2.cards.get(card.id)).toEqual(card);
    expect(await v2.reviewEvents.get(event.id)).toEqual(event);
    expect(await v2.cardStates.count()).toBe(0);
    v2.close();
  });

  it('upgrades version 2 to 3 with an index on event time, keeping all events', async () => {
    const name = 'migration-v2-to-v3-event-time';
    const v2 = createTestDatabase(name, SCHEMA_VERSIONS.slice(0, 2));
    const early = makeRatingEvent(1, { occurredAt: '2026-12-08T03:00:00.000Z' });
    const late = makeRatingEvent(2, { occurredAt: '2026-12-08T09:00:00.000Z' });
    await v2.reviewEvents.bulkAdd([late, early]);
    v2.close();

    const v3 = createTestDatabase(name, SCHEMA_VERSIONS.slice(0, 3));
    await v3.open();

    expect(v3.verno).toBe(3);
    expect(
      await v3.reviewEvents.where('occurredAt').aboveOrEqual('2026-12-08T04:00:00.000Z').toArray(),
    ).toEqual([late]);
    expect(await v3.reviewEvents.count()).toBe(2);
    v3.close();
  });

  it('upgrades the latest version to the next without losing data', async () => {
    const name = 'migration-latest-to-next';
    const current = createTestDatabase(name, SCHEMA_VERSIONS);
    const entry = makeEntry(1);
    const settings = makeSettings(2, { theme: 'dark' });
    await current.entries.add(entry);
    await current.settings.add(settings);
    expect(current.verno).toBe(LATEST);
    current.close();

    const next = createTestDatabase(name, [...SCHEMA_VERSIONS, exampleNextVersion]);
    await next.open();

    expect(next.verno).toBe(LATEST + 1);
    expect(await next.entries.get(entry.id)).toEqual({ ...entry, archived: 0 });
    expect(await next.table('entries').where('archived').equals(0).primaryKeys()).toEqual([
      entry.id,
    ]);
    expect(await next.settings.get(settings.userId)).toEqual(settings);
    next.close();
  });

  it('starts a new installation directly at the latest version', async () => {
    const db = createTestDatabase('migration-fresh', [...SCHEMA_VERSIONS, exampleNextVersion]);
    await db.open();
    await db.entries.add(makeEntry(1));

    expect(db.verno).toBe(LATEST + 1);
    expect(await db.entries.count()).toBe(1);
    db.close();
  });
});
