import type { Category } from '../../domain/category';
import type { Uuid } from '../../domain/record';
import type { Observer, Unsubscribe } from './observer';

export interface CategoryRepository {
  /** Inserts or replaces the category with the same id. */
  save: (category: Category) => Promise<void>;
  /** Deletes the category; an unknown id changes nothing. Entries are updated by the caller. */
  remove: (id: Uuid) => Promise<void>;
  get: (id: Uuid) => Promise<Category | undefined>;
  list: () => Promise<Category[]>;
  watchAll: (observer: Observer<Category[]>) => Unsubscribe;
}
