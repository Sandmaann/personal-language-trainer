import type { CardStateRepository } from '../../application/ports/card-state-repository';
import type { CardState } from '../../domain/scheduling';
import { createInMemoryStore } from './store';

export function createInMemoryCardStateRepository(): CardStateRepository {
  const store = createInMemoryStore<CardState>((state) => state.cardId);
  return {
    get: (cardId) => Promise.resolve(store.get(cardId)),
    list: () => Promise.resolve(store.all()),
    save: (state) => {
      store.put(state);
      return Promise.resolve();
    },
  };
}
