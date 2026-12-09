import { z } from 'zod';
import type { Card } from '../../domain/card';
import { timestampSchema, uuidSchema } from '../../domain/record';
import {
  MAX_ANSWER_DURATION_MS,
  REVIEW_EVENT_SCHEMA_VERSION,
  type RatingEvent,
} from '../../domain/review-event';
import {
  allowedRatings,
  cardStateSchema,
  ratingAnswerSchema,
  ratingOf,
  rebuildCardState,
  type CardState,
  type Scheduler,
} from '../../domain/scheduling';
import type { ReviewDependencies } from './dependencies';
import { loadedScheduler } from './loaded-scheduler';

export const rateCardInputSchema = z
  .object({
    cardId: uuidSchema,
    answer: ratingAnswerSchema,
    helpStagesUsed: z.number().int().nonnegative(),
    answerDurationMs: z.number().int().nonnegative(),
  })
  .strict();
export type RateCardInput = z.input<typeof rateCardInputSchema>;

export const rateCardErrorSchema = z.enum([
  'card-not-found',
  'rating-not-allowed',
  'scheduler-unavailable',
]);
export type RateCardError = z.infer<typeof rateCardErrorSchema>;

export const rateCardOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), due: timestampSchema, phase: cardStateSchema.shape.phase }),
  z.object({ ok: z.literal(false), error: rateCardErrorSchema }),
]);
export type RateCardOutput = z.infer<typeof rateCardOutputSchema>;

/**
 * Rates a card: appends exactly one rating event, then updates the cached card state
 * (ADR 0009). The log comes first; a cached state that does not match the log is rebuilt.
 */
export async function rateCard(
  dependencies: ReviewDependencies,
  input: RateCardInput,
): Promise<RateCardOutput> {
  const { cardId, answer, helpStagesUsed, answerDurationMs } = rateCardInputSchema.parse(input);
  const failure = (error: RateCardError) => rateCardOutputSchema.parse({ ok: false, error });

  const card = await dependencies.cardRepository.get(cardId);
  if (!card) return failure('card-not-found');

  const rating = ratingOf(answer);
  if (!allowedRatings(helpStagesUsed).includes(rating)) return failure('rating-not-allowed');

  const scheduler = await loadedScheduler(dependencies.scheduler);
  if (!scheduler) return failure('scheduler-unavailable');

  const current = await currentState(dependencies, scheduler, card);

  const now = dependencies.clock.now();
  const event: RatingEvent = {
    id: dependencies.idGenerator.newId(),
    userId: card.userId,
    languagePair: card.languagePair,
    createdAt: now,
    updatedAt: now,
    cardId,
    occurredAt: now,
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    type: 'rating',
    rating,
    dontKnow: answer === 'dont-know',
    helpStagesUsed,
    answerDurationMs: Math.min(answerDurationMs, MAX_ANSWER_DURATION_MS),
  };
  await dependencies.reviewLog.append(event);

  const next = scheduler.applyRating(current, rating, now);
  await dependencies.cardStateRepository.save(next);
  return rateCardOutputSchema.parse({ ok: true, due: next.due, phase: next.phase });
}

/**
 * The cached state, unless it is missing or does not match the log (e.g. a cache write failed
 * after the event was appended); then it is rebuilt from the log.
 */
async function currentState(
  dependencies: ReviewDependencies,
  scheduler: Scheduler,
  card: Card,
): Promise<CardState> {
  const [cached, events] = await Promise.all([
    dependencies.cardStateRepository.get(card.id),
    dependencies.reviewLog.listByCard(card.id),
  ]);
  const ratings = events.filter((event) => event.type === 'rating');
  const matchesLog =
    cached !== undefined &&
    cached.reps === ratings.length &&
    cached.lastReview === (ratings.at(-1)?.occurredAt ?? null);
  return matchesLog ? cached : rebuildCardState(scheduler, card, events);
}
