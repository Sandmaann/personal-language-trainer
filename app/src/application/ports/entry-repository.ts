import type { Entry } from '../../domain/entry';
import type { Uuid } from '../../domain/record';
import type { Observer, Unsubscribe } from './observer';

export interface EntryRepository {
  /** Inserts or replaces the entry with the same id. */
  save: (entry: Entry) => Promise<void>;
  get: (id: Uuid) => Promise<Entry | undefined>;
  list: () => Promise<Entry[]>;
  listByCategory: (categoryId: Uuid) => Promise<Entry[]>;
  watchAll: (observer: Observer<Entry[]>) => Unsubscribe;
}
