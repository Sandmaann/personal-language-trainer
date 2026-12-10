import Dexie, { type DexieOptions, type Table, type Transaction } from 'dexie';
import type { Card } from '../../domain/card';
import type { Category } from '../../domain/category';
import type { Entry } from '../../domain/entry';
import type { Profile } from '../../domain/profile';
import type { ReviewEvent } from '../../domain/review-event';
import type { CardState } from '../../domain/scheduling';
import type { Settings } from '../../domain/settings';

/**
 * One step of the local schema. Steps are only ever appended: a released version is never
 * changed, so every installed database can migrate forward from where it is.
 */
export interface SchemaVersion {
  version: number;
  /** Dexie store definitions: primary key first, then indexes; `null` deletes a table. */
  stores: Record<string, string | null>;
  /** Transforms existing data when the database is upgraded to this version. */
  upgrade?: (transaction: Transaction) => Promise<unknown>;
}

export const SCHEMA_VERSIONS: readonly SchemaVersion[] = [
  {
    version: 1,
    stores: {
      profiles: 'id',
      // Multi-entry index: one index key per category, so category filters stay fast.
      entries: 'id, *categoryIds',
      cards: 'id, entryId',
      reviewEvents: 'id, cardId',
      categories: 'id',
      // Keyed by user: exactly one settings record per user.
      settings: 'userId',
    },
  },
  {
    version: 2,
    // Rebuildable cache of card state (ADR 0009); `due` for the study session.
    stores: { cardStates: 'cardId, due' },
  },
  {
    version: 3,
    // Study day and session summary read the events since a time (ADR 0010).
    stores: { reviewEvents: 'id, cardId, occurredAt' },
  },
];

export const DATABASE_NAME = 'personal-language-trainer';

export class AppDatabase extends Dexie {
  declare readonly profiles: Table<Profile, string>;
  declare readonly entries: Table<Entry, string>;
  declare readonly cards: Table<Card, string>;
  declare readonly reviewEvents: Table<ReviewEvent, string>;
  declare readonly categories: Table<Category, string>;
  declare readonly settings: Table<Settings, string>;
  declare readonly cardStates: Table<CardState, string>;

  constructor(
    name: string = DATABASE_NAME,
    versions: readonly SchemaVersion[] = SCHEMA_VERSIONS,
    options?: DexieOptions,
  ) {
    super(name, options);
    for (const { version, stores, upgrade } of versions) {
      const declared = this.version(version).stores(stores);
      if (upgrade) declared.upgrade(upgrade);
    }
  }
}
