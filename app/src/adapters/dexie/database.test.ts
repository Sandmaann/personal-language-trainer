import { describe, expect, it } from 'vitest';
import { createTestDatabase } from './test-database';

describe('AppDatabase', () => {
  it('has stores for profile, entries, cards, review log, categories and settings', async () => {
    const db = createTestDatabase();
    await db.open();

    const schema = Object.fromEntries(
      db.tables.map((table) => [
        table.name,
        {
          primaryKey: table.schema.primKey.name,
          indexes: table.schema.indexes.map((index) => index.src),
        },
      ]),
    );
    expect(schema).toEqual({
      profiles: { primaryKey: 'id', indexes: [] },
      entries: { primaryKey: 'id', indexes: ['*categoryIds'] },
      cards: { primaryKey: 'id', indexes: ['entryId'] },
      reviewEvents: { primaryKey: 'id', indexes: ['cardId'] },
      categories: { primaryKey: 'id', indexes: [] },
      settings: { primaryKey: 'userId', indexes: [] },
    });
    expect(db.verno).toBe(1);
    db.close();
  });
});
