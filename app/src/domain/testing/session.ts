import type { Card } from '../card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../record';
import { REVIEW_EVENT_SCHEMA_VERSION, type RatingEvent } from '../review-event';
import type { CardState } from '../scheduling';

/** Deterministic UUID for domain tests. */
export function id(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}

const record = (n: number) => ({
  id: id(n),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
});

/** Card `n` of entry `entry` (defaults to its own entry 1000 + n). */
export function card(n: number, overrides: Partial<Card> = {}): Card {
  return {
    ...record(n),
    entryId: id(1000 + n),
    cardType: 'word-forward',
    exerciseVariant: '1',
    ...overrides,
  };
}

export function state(cardN: number, overrides: Partial<CardState> = {}): CardState {
  return {
    cardId: id(cardN),
    due: '2026-12-10T08:00:00.000Z',
    lastReview: '2026-12-06T08:00:00.000Z',
    phase: 'review',
    reps: 3,
    lapses: 0,
    stability: 4,
    stabilityFast: 3,
    difficulty: 5,
    scheduledDays: 4,
    learningStep: 0,
    scheduleStatus: 'review',
    ...overrides,
  };
}

export function rating(
  n: number,
  cardN: number,
  overrides: Partial<RatingEvent> = {},
): RatingEvent {
  return {
    ...record(5000 + n),
    type: 'rating',
    cardId: id(cardN),
    occurredAt: '2026-12-10T09:00:00.000Z',
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    rating: 'good',
    dontKnow: false,
    helpStagesUsed: 0,
    answerDurationMs: 3000,
    ...overrides,
  };
}
