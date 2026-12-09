import type { CardRepository } from '../../application/ports/card-repository';
import type { Card } from '../../domain/card';
import { createInMemoryStore } from './store';

export function createInMemoryCardRepository(): CardRepository {
  const store = createInMemoryStore<Card>((card) => card.id);
  return {
    save: (card) => {
      store.put(card);
      return Promise.resolve();
    },
    get: (id) => Promise.resolve(store.get(id)),
    list: () => Promise.resolve(store.all()),
    listByEntry: (entryId) =>
      Promise.resolve(store.all().filter((card) => card.entryId === entryId)),
    watchAll: (observer) => store.watch(store.all, observer),
  };
}
