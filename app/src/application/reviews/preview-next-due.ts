import { z } from 'zod';
import { timestampSchema, uuidSchema } from '../../domain/record';
import { ratingAnswerSchema, ratingOf, type Scheduler } from '../../domain/scheduling';
import type { Clock } from '../ports/clock';
import { loadedScheduler } from './loaded-scheduler';

export interface PreviewDependencies {
  clock: Clock;
  scheduler: Promise<Scheduler>;
}

export const previewNextDueInputSchema = z
  .object({ cardId: uuidSchema, answer: ratingAnswerSchema })
  .strict();
export type PreviewNextDueInput = z.input<typeof previewNextDueInputSchema>;

export const previewNextDueOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), now: timestampSchema, due: timestampSchema }),
  z.object({ ok: z.literal(false), error: z.literal('scheduler-unavailable') }),
]);
export type PreviewNextDueOutput = z.infer<typeof previewNextDueOutputSchema>;

/** Due date a new card would get for this answer right now; stores nothing. */
export async function previewNextDue(
  dependencies: PreviewDependencies,
  input: PreviewNextDueInput,
): Promise<PreviewNextDueOutput> {
  const { cardId, answer } = previewNextDueInputSchema.parse(input);
  const scheduler = await loadedScheduler(dependencies.scheduler);
  if (!scheduler)
    return previewNextDueOutputSchema.parse({ ok: false, error: 'scheduler-unavailable' });

  const now = dependencies.clock.now();
  const next = scheduler.applyRating(scheduler.initialState(cardId, now), ratingOf(answer), now);
  return previewNextDueOutputSchema.parse({ ok: true, now, due: next.due });
}
