import { describe, expect, it } from 'vitest';
import { createTestDatabase } from './test-database';

describe('AppDatabase', () => {
  it('has stores for profile, entries, cards, review log, categories, settings and card state', async () => {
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
      reviewEvents: { primaryKey: 'id', indexes: ['cardId', 'occurredAt'] },
      categories: { primaryKey: 'id', indexes: [] },
      settings: { primaryKey: 'userId', indexes: [] },
      cardStates: { primaryKey: 'cardId', indexes: ['due'] },
    });
    expect(db.verno).toBe(3);
    db.close();
  });
});
