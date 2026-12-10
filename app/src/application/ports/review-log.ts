import type { Timestamp, Uuid } from '../../domain/record';
import type { ReviewEvent } from '../../domain/review-event';
import type { Observer, Unsubscribe } from './observer';

/**
 * Append-only, with one exception: undoing a rating of the current session deletes it
 * (SPEC §6, ADR 0012). There is no update; card state must stay rebuildable from the log.
 */
export interface ReviewLog {
  /** Rejects when an event with the same id already exists. */
  append: (event: ReviewEvent) => Promise<void>;
  /** Events of one card, oldest `occurredAt` first. */
  listByCard: (cardId: Uuid) => Promise<ReviewEvent[]>;
  /** Events that occurred at or after `since`, oldest first (study day, session summary). */
  listSince: (since: Timestamp) => Promise<ReviewEvent[]>;
  /** Deletes one event; only `undoLastRating` uses it (ADR 0012). Unknown ids are ignored. */
  remove: (id: Uuid) => Promise<void>;
  watchByCard: (cardId: Uuid, observer: Observer<ReviewEvent[]>) => Unsubscribe;
}
