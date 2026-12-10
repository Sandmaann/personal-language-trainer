import { z } from 'zod';
import { isStudiedEntry } from '../../domain/entry';
import { timestampSchema, uuidSchema } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import { buildSessionQueue, waitUntilNext, type SessionStack } from '../../domain/session-queue';
import { DEFAULT_SETTINGS_VALUES, newCardsPerDay } from '../../domain/settings';
import { studyDayAt } from '../../domain/study-day';
import type { SessionDependencies } from './dependencies';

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
  const { clock } = dependencies;
  const now = clock.now();
  const studyDay = studyDayAt(now, clock.utcOffsetMinutes(now));

  // Reads everything each time; fine for hand-made data, revisit after large imports (ADR 0010).
  const [cards, states, entries, events, settings] = await Promise.all([
    dependencies.cardRepository.list(),
    dependencies.cardStateRepository.list(),
    dependencies.entryRepository.list(),
    dependencies.reviewLog.listSince(studyDay.start),
    dependencies.settingsRepository.get(dependencies.userId),
  ]);
  const entryIds = new Set(entries.filter(isStudiedEntry).map((entry) => entry.id));
  const ratingsToday = events.filter((event): event is RatingEvent => event.type === 'rating');

  const queue = buildSessionQueue({
    cards: cards.filter((card) => entryIds.has(card.entryId)),
    states,
    ratingsToday,
    now,
    studyDay,
    newCardsPerDay: newCardsPerDay(settings ?? DEFAULT_SETTINGS_VALUES),
  });
  const count = (stack: SessionStack) => queue.cards.filter((card) => card.stack === stack).length;
  const start = sessionStart(since, now, studyDay.start);
  return getSessionQueueOutputSchema.parse({
    since: start,
    canUndo: ratingsToday.some((event) => event.occurredAt >= start),
    cards: queue.cards,
    counts: {
      new: count('new'),
      learning: count('learning') + queue.waiting,
      review: count('review'),
    },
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
