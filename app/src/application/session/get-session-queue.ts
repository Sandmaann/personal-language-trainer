import { z } from 'zod';
import { timestampSchema, uuidSchema } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import { buildSessionQueue } from '../../domain/session-queue';
import { DEFAULT_SETTINGS_VALUES, newCardsPerDay } from '../../domain/settings';
import { studyDayAt } from '../../domain/study-day';
import type { SessionDependencies } from './dependencies';

export const getSessionQueueInputSchema = z
  .object({
    /** Start of the running session; missing starts a new one now. */
    since: timestampSchema.optional(),
  })
  .strict();
export type GetSessionQueueInput = z.input<typeof getSessionQueueInputSchema>;

export const getSessionQueueOutputSchema = z.object({
  since: timestampSchema,
  cardIds: z.array(uuidSchema),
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

  const cardIds = buildSessionQueue({
    cards: cards.filter((card) => entryIds.has(card.entryId)),
    states,
    ratingsToday,
    now,
    studyDay,
    newCardsPerDay: newCardsPerDay(settings ?? DEFAULT_SETTINGS_VALUES),
  });
  return getSessionQueueOutputSchema.parse({ since: since ?? now, cardIds });
}
