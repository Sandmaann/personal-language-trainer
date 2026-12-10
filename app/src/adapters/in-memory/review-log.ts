import type { ReviewLog } from '../../application/ports/review-log';
import type { Uuid } from '../../domain/record';
import type { ReviewEvent } from '../../domain/review-event';
import { createInMemoryStore } from './store';

export function createInMemoryReviewLog(): ReviewLog {
  const store = createInMemoryStore<ReviewEvent>((event) => event.id);
  const byCard = (cardId: Uuid) =>
    store
      .all()
      .filter((event) => event.cardId === cardId)
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));

  return {
    append: (event) => {
      if (store.has(event.id)) {
        return Promise.reject(new Error(`Review event ${event.id} already exists`));
      }
      store.put(event);
      return Promise.resolve();
    },
    listByCard: (cardId) => Promise.resolve(byCard(cardId)),
    listSince: (since) =>
      Promise.resolve(
        store
          .all()
          .filter((event) => event.occurredAt >= since)
          .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
      ),
    remove: (id) => {
      store.remove(id);
      return Promise.resolve();
    },
    watchByCard: (cardId, observer) => store.watch(() => byCard(cardId), observer),
  };
}
