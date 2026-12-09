import type { Card } from './card';
import type { Timestamp, Uuid } from './record';
import type { RatingEvent } from './review-event';
import type { CardState } from './scheduling';
import type { StudyDay } from './study-day';

export const DEFAULT_NEW_CARDS_PER_DAY = 10;
export const MAX_NEW_CARDS_PER_DAY = 100;

export interface SessionQueueInput {
  /** Cards that may be studied (entries not deleted or suspended). */
  cards: readonly Card[];
  /** Cached states; a card without state is new. */
  states: readonly CardState[];
  /** Rating events of the current study day. */
  ratingsToday: readonly RatingEvent[];
  now: Timestamp;
  studyDay: StudyDay;
  newCardsPerDay: number;
}

/**
 * Card IDs to study now, in order (ADR 0010): reviews due today, then new cards up to the
 * daily limit, then learning cards due later today (so "Again" cards come back). A card is
 * left out if a sibling of the same entry was rated today or is already ahead in the queue.
 */
export function buildSessionQueue(input: SessionQueueInput): Uuid[] {
  const { cards, states, ratingsToday, studyDay, newCardsPerDay } = input;
  const stateOf = new Map(states.map((state) => [state.cardId, state]));
  const entryOf = new Map(cards.map((card) => [card.id, card.entryId]));
  const ratingsTodayOf = countBy(ratingsToday.map((event) => event.cardId));

  const ratedTodayByEntry = new Map<Uuid, Set<Uuid>>();
  for (const cardId of ratingsTodayOf.keys()) {
    const entryId = entryOf.get(cardId);
    if (entryId === undefined) continue;
    const rated = ratedTodayByEntry.get(entryId) ?? new Set<Uuid>();
    rated.add(cardId);
    ratedTodayByEntry.set(entryId, rated);
  }

  const dueToday = (state: CardState) => state.due < studyDay.end;
  const byDue = (a: Card, b: Card) =>
    (stateOf.get(a.id)?.due ?? '').localeCompare(stateOf.get(b.id)?.due ?? '') ||
    a.id.localeCompare(b.id);

  const reviews = cards
    .filter((card) => {
      const state = stateOf.get(card.id);
      return state?.phase === 'review' && dueToday(state);
    })
    .toSorted(byDue);

  // New cards first rated today count against today's limit, across sessions.
  const newStartedToday = cards.filter((card) => {
    const state = stateOf.get(card.id);
    const today = ratingsTodayOf.get(card.id) ?? 0;
    return state !== undefined && today > 0 && today >= state.reps;
  }).length;
  const newLimit = Math.max(0, newCardsPerDay - newStartedToday);
  const fresh = cards
    .filter((card) => (stateOf.get(card.id)?.phase ?? 'new') === 'new')
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  const learning = cards
    .filter((card) => {
      const state = stateOf.get(card.id);
      return (state?.phase === 'learning' || state?.phase === 'relearning') && dueToday(state);
    })
    .toSorted(byDue);

  const queue: Uuid[] = [];
  const queuedEntries = new Set<Uuid>();
  const admit = (card: Card): boolean => {
    const ratedSiblings = [...(ratedTodayByEntry.get(card.entryId) ?? [])].filter(
      (cardId) => cardId !== card.id,
    );
    if (ratedSiblings.length > 0 || queuedEntries.has(card.entryId)) return false;
    queue.push(card.id);
    queuedEntries.add(card.entryId);
    return true;
  };

  for (const card of reviews) admit(card);
  let admittedNew = 0;
  for (const card of fresh) {
    if (admittedNew >= newLimit) break;
    if (admit(card)) admittedNew += 1;
  }
  for (const card of learning) admit(card);
  return queue;
}

function countBy(keys: readonly Uuid[]): Map<Uuid, number> {
  const counts = new Map<Uuid, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}
