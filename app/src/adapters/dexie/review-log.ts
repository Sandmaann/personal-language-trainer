import type { ReviewLog } from '../../application/ports/review-log';
import type { Uuid } from '../../domain/record';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

/** Writes only with `add`, which fails on an existing id: the log is append-only (SPEC §6). */
export function createDexieReviewLog(db: AppDatabase): ReviewLog {
  const byCard = (cardId: Uuid) =>
    db.reviewEvents.where('cardId').equals(cardId).sortBy('occurredAt');

  return {
    append: async (event) => {
      await db.reviewEvents.add(event);
    },
    listByCard: byCard,
    watchByCard: (cardId, observer) => watchQuery(() => byCard(cardId), observer),
  };
}
