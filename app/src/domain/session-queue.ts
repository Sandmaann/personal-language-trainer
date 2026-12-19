import { isActiveCard, type Card } from './card';
import type { Timestamp, Uuid } from './record';
import type { RatingEvent } from './review-event';
import type { CardState } from './scheduling';
import type { StudyDay } from './study-day';

export interface SessionQueueInput {
  /** Cards of studied entries; the caller leaves out cards of missing, deleted or suspended ones. */
  cards: readonly Card[];
  /** Cached states; a card without state is new. */
  states: readonly CardState[];
  /** Rating events of the current study day. */
  ratingsToday: readonly RatingEvent[];
  now: Timestamp;
  studyDay: StudyDay;
  newCardsPerDay: number;
}

/** Learning cards may come this much early, once nothing else is left (like Anki). */
export const LEARN_AHEAD_MS = 20 * 60 * 1000;

/** Time until the card due at `nextDue` enters the learn-ahead window and can be shown. */
export function waitUntilNext(nextDue: Timestamp, now: Timestamp): number {
  return Math.max(0, Date.parse(nextDue) - LEARN_AHEAD_MS - Date.parse(now));
}

/** The pile a card comes from; the session shows a counter per pile. */
export type SessionStack = 'new' | 'learning' | 'review';

export interface QueuedCard {
  cardId: Uuid;
  stack: SessionStack;
}

export interface SessionQueue {
  cards: QueuedCard[];
  /** Earliest learning card due later today that is not queued yet. */
  nextDue?: Timestamp | undefined;
  /** Learning cards due later today that wait outside the queue. */
  waiting: number;
}

/**
 * Cards to study now, in order (ADR 0010): learning cards that are due, reviews due today,
 * new cards up to the daily limit, then learning cards due within the learn-ahead window. A
 * learning card due later waits (`nextDue`), so a card with a short interval does not keep
 * coming back ahead of the others. A card is left out if a sibling of the same entry was rated
 * today or is already ahead in the queue. Suspended cards never come up, but their ratings
 * today still keep their siblings out and count against the new-card limit.
 */
export function buildSessionQueue(input: SessionQueueInput): SessionQueue {
  const { cards, states, ratingsToday, now, studyDay, newCardsPerDay } = input;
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

  const studied = cards.filter(isActiveCard);
  const reviews = studied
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
  const fresh = studied
    .filter((card) => (stateOf.get(card.id)?.phase ?? 'new') === 'new')
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  const learning = studied
    .filter((card) => {
      const state = stateOf.get(card.id);
      return (state?.phase === 'learning' || state?.phase === 'relearning') && dueToday(state);
    })
    .toSorted(byDue);
  const aheadLimit = new Date(Date.parse(now) + LEARN_AHEAD_MS).toISOString();
  const dueBy = (limit: Timestamp) => (card: Card) => (stateOf.get(card.id)?.due ?? '') <= limit;

  const queue: QueuedCard[] = [];
  const queuedEntries = new Set<Uuid>();
  const hasRatedSibling = (card: Card) =>
    [...(ratedTodayByEntry.get(card.entryId) ?? [])].some((cardId) => cardId !== card.id);
  const admit = (card: Card, stack: SessionStack): boolean => {
    if (hasRatedSibling(card) || queuedEntries.has(card.entryId)) return false;
    queue.push({ cardId: card.id, stack });
    queuedEntries.add(card.entryId);
    return true;
  };

  for (const card of learning.filter(dueBy(now))) admit(card, 'learning');
  for (const card of reviews) admit(card, 'review');
  let admittedNew = 0;
  for (const card of fresh) {
    if (admittedNew >= newLimit) break;
    if (admit(card, 'new')) admittedNew += 1;
  }
  const later: Card[] = [];
  for (const card of learning.filter((card) => !dueBy(now)(card))) {
    if (dueBy(aheadLimit)(card)) admit(card, 'learning');
    else if (!hasRatedSibling(card) && !queuedEntries.has(card.entryId)) later.push(card);
  }
  const [next] = later;
  return {
    cards: queue,
    nextDue: next ? stateOf.get(next.id)?.due : undefined,
    waiting: later.length,
  };
}

function countBy(keys: readonly Uuid[]): Map<Uuid, number> {
  const counts = new Map<Uuid, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}
