import { z } from 'zod';
import type { RatingEvent } from '../../domain/review-event';
import { timestampSchema, uuidSchema } from '../../domain/record';
import { rebuildCardState } from '../../domain/scheduling';
import type { ReviewDependencies } from './dependencies';
import { loadedScheduler } from './loaded-scheduler';

export const undoLastRatingInputSchema = z.object({ since: timestampSchema }).strict();
export type UndoLastRatingInput = z.input<typeof undoLastRatingInputSchema>;

export const undoLastRatingErrorSchema = z.enum(['nothing-to-undo', 'scheduler-unavailable']);
export type UndoLastRatingError = z.infer<typeof undoLastRatingErrorSchema>;

export const undoLastRatingOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), cardId: uuidSchema }),
  z.object({ ok: z.literal(false), error: undoLastRatingErrorSchema }),
]);
export type UndoLastRatingOutput = z.infer<typeof undoLastRatingOutputSchema>;

export type UndoDependencies = Pick<
  ReviewDependencies,
  'reviewLog' | 'cardRepository' | 'cardStateRepository' | 'scheduler'
>;

/**
 * Deletes the latest rating at or after the session start and rebuilds that card's state from
 * the remaining log (SPEC §6, ADR 0012). Refresh events and earlier sessions stay untouched.
 */
export async function undoLastRating(
  dependencies: UndoDependencies,
  input: UndoLastRatingInput,
): Promise<UndoLastRatingOutput> {
  const { since } = undoLastRatingInputSchema.parse(input);
  const failure = (error: UndoLastRatingError) =>
    undoLastRatingOutputSchema.parse({ ok: false, error });

  const last = (await dependencies.reviewLog.listSince(since))
    .filter((event): event is RatingEvent => event.type === 'rating')
    .reduce<RatingEvent | undefined>(
      (latest, event) => (latest && latest.occurredAt > event.occurredAt ? latest : event),
      undefined,
    );
  if (!last) return failure('nothing-to-undo');

  // Checked before deleting, so a failed load never leaves the log changed without a rebuild.
  const scheduler = await loadedScheduler(dependencies.scheduler);
  if (!scheduler) return failure('scheduler-unavailable');

  await dependencies.reviewLog.remove(last.id);

  const card = await dependencies.cardRepository.get(last.cardId);
  if (card) {
    const events = await dependencies.reviewLog.listByCard(card.id);
    await dependencies.cardStateRepository.save(rebuildCardState(scheduler, card, events));
  }
  return undoLastRatingOutputSchema.parse({ ok: true, cardId: last.cardId });
}
