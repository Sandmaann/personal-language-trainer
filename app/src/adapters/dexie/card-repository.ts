import type { CardRepository } from '../../application/ports/card-repository';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

export function createDexieCardRepository(db: AppDatabase): CardRepository {
  return {
    save: async (card) => {
      await db.cards.put(card);
    },
    get: (id) => db.cards.get(id),
    list: () => db.cards.toArray(),
    listByEntry: (entryId) => db.cards.where('entryId').equals(entryId).toArray(),
    watchAll: (observer) => watchQuery(() => db.cards.toArray(), observer),
  };
}
