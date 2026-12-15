import { z } from 'zod';
import { waitUntilNext } from '../../domain/session-queue';
import type { SessionDependencies } from './dependencies';
import { loadTodayQueue } from './load-today-queue';

const countSchema = z.number().int().nonnegative();

export const getTodayOverviewOutputSchema = z.object({
  /** Learning and review cards for today, as in the session counters (ADR 0010). */
  due: countSchema,
  /** New cards the session still shows today. */
  new: countSchema,
  /** Distinct cards rated since the study day started. */
  done: countSchema,
  /** Only when nothing can be shown now but a learning card comes later today. */
  waitMs: countSchema.optional(),
});
export type GetTodayOverviewOutput = z.infer<typeof getTodayOverviewOutputSchema>;

/** What the start page shows for today; same numbers as the session. */
export async function getTodayOverview(
  dependencies: SessionDependencies,
): Promise<GetTodayOverviewOutput> {
  const { now, queue, ratingsToday, counts } = await loadTodayQueue(dependencies);
  return getTodayOverviewOutputSchema.parse({
    due: counts.learning + counts.review,
    new: counts.new,
    // Undo removes the rating, so an undone card drops out of this count again.
    done: new Set(ratingsToday.map((event) => event.cardId)).size,
    ...(queue.cards.length === 0 && queue.nextDue !== undefined
      ? { waitMs: waitUntilNext(queue.nextDue, now) }
      : {}),
  });
}
