import type { Timestamp, Uuid } from '../../domain/record';
import type { ReviewEvent } from '../../domain/review-event';
import type { Observer, Unsubscribe } from './observer';

/**
 * Append-only: there is deliberately no update or delete, because card state must stay
 * rebuildable from the log (SPEC §6).
 */
export interface ReviewLog {
  /** Rejects when an event with the same id already exists. */
  append: (event: ReviewEvent) => Promise<void>;
  /** Events of one card, oldest `occurredAt` first. */
  listByCard: (cardId: Uuid) => Promise<ReviewEvent[]>;
  /** Events that occurred at or after `since`, oldest first (study day, session summary). */
  listSince: (since: Timestamp) => Promise<ReviewEvent[]>;
  watchByCard: (cardId: Uuid, observer: Observer<ReviewEvent[]>) => Unsubscribe;
}
