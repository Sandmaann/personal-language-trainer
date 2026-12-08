import type { EntryRepository } from '../../application/ports/entry-repository';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

export function createDexieEntryRepository(db: AppDatabase): EntryRepository {
  return {
    save: async (entry) => {
      await db.entries.put(entry);
    },
    get: (id) => db.entries.get(id),
    list: () => db.entries.toArray(),
    listByCategory: (categoryId) => db.entries.where('categoryIds').equals(categoryId).toArray(),
    watchAll: (observer) => watchQuery(() => db.entries.toArray(), observer),
  };
}
