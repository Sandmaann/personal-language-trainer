import { z } from 'zod';
import { timestampSchema, uuidSchema } from '../../domain/record';
import { waitUntilNext } from '../../domain/session-queue';
import type { SessionDependencies } from './dependencies';
import { loadTodayQueue } from './load-today-queue';

export const getSessionQueueInputSchema = z
  .object({
    /**
     * Start of the running session, e.g. from the URL. Missing or invalid starts a new session
     * now; a start before today's study day is moved to the day's start.
     */
    since: z.string().max(64).optional(),
  })
  .strict();
export type GetSessionQueueInput = z.input<typeof getSessionQueueInputSchema>;

const stackSchema = z.enum(['new', 'learning', 'review']);

export const getSessionQueueOutputSchema = z.object({
  since: timestampSchema,
  /** Cards in order; the first is the one to show, its stack gets the marker. */
  cards: z.array(z.object({ cardId: uuidSchema, stack: stackSchema })),
  /** Cards per stack for the counters; learning includes cards waiting for later today. */
  counts: z.object({
    new: z.number().int().nonnegative(),
    learning: z.number().int().nonnegative(),
    review: z.number().int().nonnegative(),
  }),
  /** A rating of this session exists that undo can take back (ADR 0012). */
  canUndo: z.boolean(),
  /** Only when the queue is empty but a learning card comes later today: time until it can show. */
  waitMs: z.number().int().nonnegative().optional(),
});
export type GetSessionQueueOutput = z.infer<typeof getSessionQueueOutputSchema>;

/**
 * Cards to study now, rebuilt from the stored data on every call (ADR 0010), so a session
 * can end, reload or continue at any time without losing anything.
 */
export async function getSessionQueue(
  dependencies: SessionDependencies,
  input: GetSessionQueueInput = {},
): Promise<GetSessionQueueOutput> {
  const { since } = getSessionQueueInputSchema.parse(input);
  const { now, studyDay, queue, ratingsToday, counts } = await loadTodayQueue(dependencies);
  const start = sessionStart(since, now, studyDay.start);
  return getSessionQueueOutputSchema.parse({
    since: start,
    canUndo: ratingsToday.some((event) => event.occurredAt >= start),
    cards: queue.cards,
    counts,
    ...(queue.cards.length === 0 && queue.nextDue !== undefined
      ? { waitMs: waitUntilNext(queue.nextDue, now) }
      : {}),
  });
}

function sessionStart(since: string | undefined, now: string, dayStart: string): string {
  const valid = timestampSchema.safeParse(since);
  if (!valid.success) return now;
  return valid.data < dayStart ? dayStart : valid.data;
}
