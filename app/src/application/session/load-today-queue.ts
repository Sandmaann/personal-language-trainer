import { isStudiedEntry } from '../../domain/entry';
import type { Timestamp, Uuid } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import {
  buildSessionQueue,
  type SessionQueue,
  type SessionStack,
} from '../../domain/session-queue';
import { DEFAULT_SETTINGS_VALUES, newCardsPerDay } from '../../domain/settings';
import { studyDayAt, type StudyDay } from '../../domain/study-day';
import type { SessionDependencies } from './dependencies';

export interface TodayQueue {
  now: Timestamp;
  studyDay: StudyDay;
  queue: SessionQueue;
  /** Rating events of the current study day. */
  ratingsToday: RatingEvent[];
  /** Entry of every stored card, also of deleted entries; counts on the start page are per entry. */
  entryOfCard: ReadonlyMap<Uuid, Uuid>;
  /** Cards per stack; learning includes cards waiting for later today. */
  counts: Record<SessionStack, number>;
}

/**
 * Today's queue from the stored data (ADR 0010). Shared by the session and the start page, so
 * both always show the same numbers.
 */
export async function loadTodayQueue(dependencies: SessionDependencies): Promise<TodayQueue> {
  const { clock } = dependencies;
  const now = clock.now();
  const studyDay = studyDayAt(now, clock.utcOffsetMinutes(now));

  // Reads everything each time; fine for hand-made data, revisit after large imports (ADR 0010).
  const [cards, states, entries, events, settings] = await Promise.all([
    dependencies.cardRepository.list(),
    dependencies.cardStateRepository.list(),
    dependencies.entryRepository.list(),
    dependencies.reviewLog.listSince(studyDay.start),
    dependencies.settingsRepository.get(dependencies.userId),
  ]);
  const entryIds = new Set(entries.filter(isStudiedEntry).map((entry) => entry.id));
  const ratingsToday = events.filter((event): event is RatingEvent => event.type === 'rating');

  const queue = buildSessionQueue({
    cards: cards.filter((card) => entryIds.has(card.entryId)),
    states,
    ratingsToday,
    now,
    studyDay,
    newCardsPerDay: newCardsPerDay(settings ?? DEFAULT_SETTINGS_VALUES),
  });
  const count = (stack: SessionStack) => queue.cards.filter((card) => card.stack === stack).length;
  return {
    now,
    studyDay,
    queue,
    ratingsToday,
    entryOfCard: new Map(cards.map((card) => [card.id, card.entryId])),
    counts: {
      new: count('new'),
      learning: count('learning') + queue.waiting,
      review: count('review'),
    },
  };
}
