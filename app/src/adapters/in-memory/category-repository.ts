import type { CategoryRepository } from '../../application/ports/category-repository';
import type { Category } from '../../domain/category';
import { createInMemoryStore } from './store';

export function createInMemoryCategoryRepository(): CategoryRepository {
  const store = createInMemoryStore<Category>((category) => category.id);
  return {
    save: (category) => {
      store.put(category);
      return Promise.resolve();
    },
    remove: (id) => {
      store.remove(id);
      return Promise.resolve();
    },
    get: (id) => Promise.resolve(store.get(id)),
    list: () => Promise.resolve(store.all()),
    watchAll: (observer) => store.watch(store.all, observer),
  };
}
