import { z } from 'zod';
import type { Uuid } from '../../domain/record';
import { waitUntilNext } from '../../domain/session-queue';
import type { SessionDependencies } from './dependencies';
import { loadTodayQueue } from './load-today-queue';

const countSchema = z.number().int().nonnegative();

export const getTodayOverviewOutputSchema = z.object({
  /** Learning and review cards for today, as in the session counters (ADR 0010). */
  due: countSchema,
  /** Entries with a new card the session still shows today. */
  new: countSchema,
  /** Distinct entries with a card rated since the study day started. */
  done: countSchema,
  /** Only when nothing can be shown now but a learning card comes later today. */
  waitMs: countSchema.optional(),
});
export type GetTodayOverviewOutput = z.infer<typeof getTodayOverviewOutputSchema>;

/**
 * What the start page shows for today. Due reviews are counted per card, as in the session;
 * new and done count entries, since progress is shown per entry (SPEC §6).
 */
export async function getTodayOverview(
  dependencies: SessionDependencies,
): Promise<GetTodayOverviewOutput> {
  const { now, queue, ratingsToday, entryOfCard, counts } = await loadTodayQueue(dependencies);
  // A card without a stored record still counts, as its own entry.
  const entries = (cardIds: readonly Uuid[]) =>
    new Set(cardIds.map((cardId) => entryOfCard.get(cardId) ?? cardId)).size;
  return getTodayOverviewOutputSchema.parse({
    due: counts.learning + counts.review,
    new: entries(queue.cards.filter((card) => card.stack === 'new').map((card) => card.cardId)),
    // Undo removes the rating, so an undone card drops out of this count again.
    done: entries(ratingsToday.map((event) => event.cardId)),
    ...(queue.cards.length === 0 && queue.nextDue !== undefined
      ? { waitMs: waitUntilNext(queue.nextDue, now) }
      : {}),
  });
}
