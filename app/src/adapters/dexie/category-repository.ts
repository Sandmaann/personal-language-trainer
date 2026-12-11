import type { CategoryRepository } from '../../application/ports/category-repository';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

export function createDexieCategoryRepository(db: AppDatabase): CategoryRepository {
  return {
    save: async (category) => {
      await db.categories.put(category);
    },
    remove: async (id) => {
      await db.categories.delete(id);
    },
    get: (id) => db.categories.get(id),
    list: () => db.categories.toArray(),
    watchAll: (observer) => watchQuery(() => db.categories.toArray(), observer),
  };
}
