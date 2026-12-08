import type { EntryRepository } from '../../application/ports/entry-repository';
import type { Entry } from '../../domain/entry';
import { createInMemoryStore } from './store';

export function createInMemoryEntryRepository(): EntryRepository {
  const store = createInMemoryStore<Entry>((entry) => entry.id);
  return {
    save: (entry) => {
      store.put(entry);
      return Promise.resolve();
    },
    get: (id) => Promise.resolve(store.get(id)),
    list: () => Promise.resolve(store.all()),
    listByCategory: (categoryId) =>
      Promise.resolve(store.all().filter((entry) => entry.categoryIds.includes(categoryId))),
    watchAll: (observer) => store.watch(store.all, observer),
  };
}
