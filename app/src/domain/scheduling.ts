import { DefaultScheduler, Rating as FsrsRating, type DefaultSchedulerCard } from 'ts-fsrs';
import { z } from 'zod';
import type { Card } from './card';
import { timestampSchema, uuidSchema, type Timestamp, type Uuid } from './record';
import { ratingSchema, type Rating, type RatingEvent, type ReviewEvent } from './review-event';

/** The only place with FSRS settings (ADR 0009); changing them affects future intervals only. */
const SCHEDULER_OPTIONS = { desiredRetention: 0.9, enableFuzz: true } as const;

/** Index = ts-fsrs `State` value. */
const PHASES = ['new', 'learning', 'review', 'relearning'] as const;
const FSRS_STATE = { new: 0, learning: 1, review: 2, relearning: 3 } as const;

/**
 * Derived scheduling state of one card: a cache, rebuildable from the review log (SPEC §6).
 * Mirrors the FSRS-7 card of ts-fsrs with ISO strings instead of dates.
 */
export const cardStateSchema = z.object({
  cardId: uuidSchema,
  due: timestampSchema,
  lastReview: timestampSchema.nullable(),
  phase: z.enum(PHASES),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  stability: z.number().nonnegative(),
  stabilityFast: z.number().nonnegative(),
  difficulty: z.number().nonnegative(),
  scheduledDays: z.number().nonnegative(),
  learningStep: z.number().int().nonnegative(),
  /** ts-fsrs status, kept so the state round-trips through the library. */
  scheduleStatus: z.enum(['new', 'learning', 'review']),
});
export type CardState = z.infer<typeof cardStateSchema>;

export interface Scheduler {
  initialState: (cardId: Uuid, createdAt: Timestamp) => CardState;
  applyRating: (state: CardState, rating: Rating, at: Timestamp) => CardState;
}

const FSRS_RATING = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
} as const satisfies Record<Rating, number>;

type FsrsCard = DefaultSchedulerCard;

/** Loads the FSRS model; create it once (ADR 0009). */
export async function createScheduler(): Promise<Scheduler> {
  const fsrs = await DefaultScheduler(SCHEDULER_OPTIONS);
  return {
    initialState: (cardId, createdAt) =>
      toCardState(fsrs.newCard({ now: new Date(createdAt), cardId })),
    applyRating: (state, rating, at) =>
      toCardState(
        fsrs.review({ card: toFsrsCard(state), grade: FSRS_RATING[rating], now: new Date(at) })
          .card,
      ),
  };
}

/** What the learner can answer: a rating or "don't know" (SPEC §9). */
export const ratingAnswerSchema = z.union([ratingSchema, z.literal('dont-know')]);
export type RatingAnswer = z.infer<typeof ratingAnswerSchema>;

/** "Don't know" counts as Again for scheduling; it is stored separately. */
export function ratingOf(answer: RatingAnswer): Rating {
  return answer === 'dont-know' ? 'again' : answer;
}

/** Helping yourself limits the rating to at most Hard (SPEC §9). */
export function allowedRatings(helpStagesUsed: number): readonly Rating[] {
  return helpStagesUsed > 0 ? ['again', 'hard'] : ['again', 'hard', 'good', 'easy'];
}

/**
 * Replays the card's rating events in time order from a new card. Refresh events do not
 * affect scheduling (SPEC §9).
 */
export function rebuildCardState(
  scheduler: Scheduler,
  card: Pick<Card, 'id' | 'createdAt'>,
  events: readonly ReviewEvent[],
): CardState {
  return events
    .filter((event): event is RatingEvent => event.cardId === card.id && event.type === 'rating')
    .toSorted((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .reduce(
      (state, event) => scheduler.applyRating(state, event.rating, event.occurredAt),
      scheduler.initialState(card.id, card.createdAt),
    );
}

/**
 * Whether a cached state still matches the card's log; a cache write may fail after the event
 * was appended, or undo may have removed an event (ADR 0009, ADR 0012).
 */
export function matchesLog(
  cached: CardState | undefined,
  events: readonly ReviewEvent[],
): cached is CardState {
  const ratings = events.filter((event) => event.type === 'rating');
  return (
    cached !== undefined &&
    cached.reps === ratings.length &&
    cached.lastReview === (ratings.at(-1)?.occurredAt ?? null)
  );
}

function toCardState(card: FsrsCard): CardState {
  return cardStateSchema.parse({
    cardId: card.cardId,
    due: card.dueAt.toISOString(),
    lastReview: card.lastReviewAt?.toISOString() ?? null,
    phase: PHASES[card.state],
    reps: card.reps,
    lapses: card.lapses,
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
    scheduleStatus: card.scheduleStatus,
  });
}

function toFsrsCard(state: CardState): FsrsCard {
  return {
    cardId: state.cardId,
    dueAt: new Date(state.due),
    lastReviewAt: state.lastReview === null ? null : new Date(state.lastReview),
    state: FSRS_STATE[state.phase],
    reps: state.reps,
    lapses: state.lapses,
    stability: state.stability,
    stabilityFast: state.stabilityFast,
    difficulty: state.difficulty,
    scheduledDays: state.scheduledDays,
    learningStep: state.learningStep,
    scheduleStatus: state.scheduleStatus,
  };
}
