import { z } from 'zod';
import { timestampSchema, uuidSchema } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import { buildSessionQueue } from '../../domain/session-queue';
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
  /** Cards per stack, for the counters. */
  counts: z.object({
    new: z.number().int().nonnegative(),
    learning: z.number().int().nonnegative(),
    review: z.number().int().nonnegative(),
  }),
  /** When the queue is empty but a learning card is due later today. */
  nextDue: timestampSchema.optional(),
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
  const entryIds = new Set(entries.map((entry) => entry.id));
  const ratingsToday = events.filter((event): event is RatingEvent => event.type === 'rating');

  const queue = buildSessionQueue({
    cards: cards.filter((card) => entryIds.has(card.entryId)),
    states,
    ratingsToday,
    now,
    studyDay,
    newCardsPerDay: newCardsPerDay(settings ?? DEFAULT_SETTINGS_VALUES),
  });
  const count = (stack: string) => queue.cards.filter((card) => card.stack === stack).length;
  return getSessionQueueOutputSchema.parse({
    since: sessionStart(since, now, studyDay.start),
    cards: queue.cards,
    counts: { new: count('new'), learning: count('learning'), review: count('review') },
    ...(queue.nextDue === undefined ? {} : { nextDue: queue.nextDue }),
  });
}

function sessionStart(since: string | undefined, now: string, dayStart: string): string {
  const valid = timestampSchema.safeParse(since);
  if (!valid.success) return now;
  return valid.data < dayStart ? dayStart : valid.data;
}
