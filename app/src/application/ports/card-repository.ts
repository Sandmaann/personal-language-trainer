import type { Card } from '../../domain/card';
import type { Uuid } from '../../domain/record';
import type { Observer, Unsubscribe } from './observer';

export interface CardRepository {
  /** Inserts or replaces the card with the same id. */
  save: (card: Card) => Promise<void>;
  get: (id: Uuid) => Promise<Card | undefined>;
  list: () => Promise<Card[]>;
  listByEntry: (entryId: Uuid) => Promise<Card[]>;
  watchAll: (observer: Observer<Card[]>) => Unsubscribe;
}
