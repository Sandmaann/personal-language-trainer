import { describe, expect, it } from 'vitest';
import type { ReviewLog } from '../../application/ports/review-log';
import { makeRatingEvent, makeRefreshEvent, uuid } from './fixtures';
import { observe, settle, untilLatest } from './observe';

export function describeReviewLogContract(create: () => ReviewLog | Promise<ReviewLog>): void {
  describe('ReviewLog contract', () => {
    it('offers no update operation and no delete besides removing one event', async () => {
      const log = await create();
      const writeOperations = ['update', 'put', 'save', 'delete', 'clear'];
      expect(writeOperations.filter((name) => name in log)).toEqual([]);
    });

    it('removes one event and keeps the others', async () => {
      const log = await create();
      const card = uuid(200);
      const kept = makeRatingEvent(1, { cardId: card, occurredAt: '2026-12-08T08:00:00.000Z' });
      const removed = makeRatingEvent(2, { cardId: card, occurredAt: '2026-12-08T09:00:00.000Z' });
      await log.append(kept);
      await log.append(removed);

      await log.remove(removed.id);
      await log.remove(uuid(299));

      expect(await log.listByCard(card)).toEqual([kept]);
      expect(await log.listSince('2026-12-08T00:00:00.000Z')).toEqual([kept]);
    });

    it('emits the events of a card again after a removal', async () => {
      const log = await create();
      const card = uuid(200);
      const event = makeRatingEvent(1, { cardId: card });
      await log.append(event);
      const observed = observe<unknown>((observer) => log.watchByCard(card, observer));
      await untilLatest(observed, [event]);

      await log.remove(event.id);

      await untilLatest(observed, []);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('lists the events of a card oldest first', async () => {
      const log = await create();
      const card = uuid(200);
      const later = makeRatingEvent(1, { cardId: card, occurredAt: '2026-12-08T12:00:00.000Z' });
      const earlier = makeRefreshEvent(2, { cardId: card, occurredAt: '2026-12-08T08:00:00.000Z' });
      const otherCard = makeRatingEvent(3, { cardId: uuid(201) });
      await log.append(later);
      await log.append(earlier);
      await log.append(otherCard);

      expect(await log.listByCard(card)).toEqual([earlier, later]);
      expect(await log.listByCard(uuid(202))).toEqual([]);
    });

    it('lists the events since a time, oldest first, including that time', async () => {
      const log = await create();
      const before = makeRatingEvent(1, {
        cardId: uuid(200),
        occurredAt: '2026-12-08T03:59:59.999Z',
      });
      const atStart = makeRatingEvent(2, {
        cardId: uuid(201),
        occurredAt: '2026-12-08T04:00:00.000Z',
      });
      const later = makeRefreshEvent(3, {
        cardId: uuid(200),
        occurredAt: '2026-12-08T09:00:00.000Z',
      });
      await log.append(later);
      await log.append(before);
      await log.append(atStart);

      expect(await log.listSince('2026-12-08T04:00:00.000Z')).toEqual([atStart, later]);
      expect(await log.listSince('2026-12-09T00:00:00.000Z')).toEqual([]);
    });

    it('stores rating and refresh events with their details', async () => {
      const log = await create();
      const card = uuid(200);
      const multipleChoice = makeRatingEvent(1, {
        cardId: card,
        rating: 'again',
        dontKnow: false,
        chosenOptionId: 'c',
        occurredAt: '2026-12-08T10:00:00.000Z',
      });
      const dontKnow = makeRatingEvent(2, {
        cardId: card,
        rating: 'again',
        dontKnow: true,
        occurredAt: '2026-12-08T10:01:00.000Z',
      });
      const refresh = makeRefreshEvent(3, {
        cardId: card,
        result: 'didnt-know',
        occurredAt: '2026-12-08T10:02:00.000Z',
      });
      await log.append(multipleChoice);
      await log.append(dontKnow);
      await log.append(refresh);

      expect(await log.listByCard(card)).toEqual([multipleChoice, dontKnow, refresh]);
    });

    it('rejects an event whose id already exists and keeps the original', async () => {
      const log = await create();
      const original = makeRatingEvent(1, { rating: 'good' });
      await log.append(original);

      await expect(log.append(makeRatingEvent(1, { rating: 'easy' }))).rejects.toThrow();
      expect(await log.listByCard(original.cardId)).toEqual([original]);
    });

    it('emits the events of a card and again after an append', async () => {
      const log = await create();
      const card = uuid(200);
      const observed = observe<unknown>((observer) => log.watchByCard(card, observer));
      await untilLatest(observed, []);

      const event = makeRatingEvent(1, { cardId: card });
      await log.append(event);
      await untilLatest(observed, [event]);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('stops emitting after unsubscribe', async () => {
      const log = await create();
      const card = uuid(200);
      const observed = observe<unknown>((observer) => log.watchByCard(card, observer));
      await untilLatest(observed, []);
      observed.unsubscribe();
      const count = observed.values.length;

      await log.append(makeRatingEvent(1, { cardId: card }));
      await settle();
      expect(observed.values).toHaveLength(count);
    });
  });
}
