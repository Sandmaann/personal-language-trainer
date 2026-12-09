import { z } from 'zod';
import { timestampSchema, uuidSchema } from '../../domain/record';
import {
  MAX_ANSWER_DURATION_MS,
  REVIEW_EVENT_SCHEMA_VERSION,
  ratingSchema,
  type RatingEvent,
} from '../../domain/review-event';
import {
  allowedRatings,
  cardStateSchema,
  rebuildCardState,
  type Scheduler,
} from '../../domain/scheduling';
import type { ReviewDependencies } from './dependencies';

export const rateCardInputSchema = z
  .object({
    cardId: uuidSchema,
    /** "Don't know" counts as Again but is stored separately (SPEC §9). */
    answer: z.union([ratingSchema, z.literal('dont-know')]),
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
 * (ADR 0009). The log comes first, so a failed cache write is repaired by the next rebuild.
 */
export async function rateCard(
  dependencies: ReviewDependencies,
  input: RateCardInput,
): Promise<RateCardOutput> {
  const { cardId, answer, helpStagesUsed, answerDurationMs } = rateCardInputSchema.parse(input);
  const failure = (error: RateCardError) => rateCardOutputSchema.parse({ ok: false, error });

  const card = await dependencies.cardRepository.get(cardId);
  if (!card) return failure('card-not-found');

  const rating = answer === 'dont-know' ? 'again' : answer;
  if (!allowedRatings(helpStagesUsed).includes(rating)) return failure('rating-not-allowed');

  const scheduler = await schedulerOrUndefined(dependencies.scheduler);
  if (!scheduler) return failure('scheduler-unavailable');

  const current =
    (await dependencies.cardStateRepository.get(cardId)) ??
    rebuildCardState(scheduler, card, await dependencies.reviewLog.listByCard(cardId));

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

async function schedulerOrUndefined(pending: Promise<Scheduler>): Promise<Scheduler | undefined> {
  try {
    return await pending;
  } catch {
    return undefined;
  }
}
