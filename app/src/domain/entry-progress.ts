import { isActiveCard, type Card } from './card';
import type { Timestamp, Uuid } from './record';
import type { RatingEvent, ReviewEvent } from './review-event';
import type { CardState } from './scheduling';
import type { StudyDay } from './study-day';

/** Learned means the FSRS review phase; a lapse makes a card learning again. */
export type ProgressStatus = 'new' | 'learning' | 'learned';

export interface ProgressValues {
  status: ProgressStatus;
  /** Rating events, repeats included. */
  reviews: number;
  /** Share of ratings that were known; null without ratings. */
  successRate: number | null;
  /** Earliest due date of the rated cards; null while nothing was rated. */
  nextDue: Timestamp | null;
  /** Whether `nextDue` falls before the end of the study day. */
  dueToday: boolean;
}

export interface CardProgress extends ProgressValues {
  cardId: Uuid;
  cardType: string;
  suspended: boolean;
}

export interface EntryProgress extends ProgressValues {
  /** One per card, in the order given; suspended cards included. */
  cards: CardProgress[];
}

export interface EntryProgressInput {
  /** Cards of one entry. */
  cards: readonly Card[];
  /** Current states; a card without state counts as new. */
  states: readonly CardState[];
  /** Log events of the entry's cards; refresh events do not count (SPEC §9). */
  events: readonly ReviewEvent[];
  studyDay: StudyDay;
  /** Whether Hard counts as known (setting, as in the session summary). */
  hardCountsAsKnown: boolean;
}

/**
 * Progress of one entry from its cards (SPEC §6): computed on request, never stored. Combined
 * values cover the active cards only; suspended cards keep their own values in `cards`.
 */
export function entryProgress(input: EntryProgressInput): EntryProgress {
  const stateOf = new Map(input.states.map((state) => [state.cardId, state]));
  const ratings = input.events.filter((event): event is RatingEvent => event.type === 'rating');
  const valuesOf = (cards: readonly Card[]): ProgressValues => {
    const ids = new Set(cards.map((card) => card.id));
    const states = cards.map((card) => stateOf.get(card.id));
    return {
      status: combinedStatus(states.map(statusOf)),
      ...ratingValues(
        ratings.filter((event) => ids.has(event.cardId)),
        input.hardCountsAsKnown,
      ),
      ...dueValues(states, input.studyDay),
    };
  };

  return {
    ...valuesOf(input.cards.filter(isActiveCard)),
    cards: input.cards.map((card) => ({
      cardId: card.id,
      cardType: card.cardType,
      suspended: !isActiveCard(card),
      ...valuesOf([card]),
    })),
  };
}

function statusOf(state: CardState | undefined): ProgressStatus {
  if (state === undefined || state.phase === 'new') return 'new';
  return state.phase === 'review' ? 'learned' : 'learning';
}

/** Learned only when every card is; new only while no card was rated. */
function combinedStatus(statuses: readonly ProgressStatus[]): ProgressStatus {
  if (statuses.every((status) => status === 'new')) return 'new';
  if (statuses.every((status) => status === 'learned')) return 'learned';
  return 'learning';
}

function ratingValues(
  ratings: readonly RatingEvent[],
  hardCountsAsKnown: boolean,
): Pick<ProgressValues, 'reviews' | 'successRate'> {
  const known = ratings.filter(
    (event) =>
      !event.dontKnow &&
      (event.rating === 'good' ||
        event.rating === 'easy' ||
        (hardCountsAsKnown && event.rating === 'hard')),
  ).length;
  return {
    reviews: ratings.length,
    successRate: ratings.length === 0 ? null : known / ratings.length,
  };
}

function dueValues(
  states: readonly (CardState | undefined)[],
  studyDay: StudyDay,
): Pick<ProgressValues, 'nextDue' | 'dueToday'> {
  const nextDue =
    states
      .filter((state): state is CardState => state !== undefined && state.phase !== 'new')
      .map((state) => state.due)
      .toSorted((a, b) => Date.parse(a) - Date.parse(b))
      .at(0) ?? null;
  return { nextDue, dueToday: nextDue !== null && Date.parse(nextDue) < Date.parse(studyDay.end) };
}
