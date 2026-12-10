import type { ReviewLog } from '../../application/ports/review-log';
import type { Uuid } from '../../domain/record';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

/**
 * Writes with `add`, which fails on an existing id; `remove` exists only for undoing a rating
 * of the current session (SPEC §6, ADR 0012).
 */
export function createDexieReviewLog(db: AppDatabase): ReviewLog {
  const byCard = (cardId: Uuid) =>
    db.reviewEvents.where('cardId').equals(cardId).sortBy('occurredAt');

  return {
    append: async (event) => {
      await db.reviewEvents.add(event);
    },
    listByCard: byCard,
    listSince: (since) => db.reviewEvents.where('occurredAt').aboveOrEqual(since).toArray(),
    remove: async (id) => {
      await db.reviewEvents.delete(id);
    },
    watchByCard: (cardId, observer) => watchQuery(() => byCard(cardId), observer),
  };
}
