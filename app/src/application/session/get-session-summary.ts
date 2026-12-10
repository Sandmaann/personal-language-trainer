import { z } from 'zod';
import { timestampSchema } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import { summarizeSession } from '../../domain/session-summary';
import { DEFAULT_SETTINGS_VALUES, hardCountsAsKnown } from '../../domain/settings';
import type { SessionDependencies } from './dependencies';

export const getSessionSummaryInputSchema = z.object({ since: timestampSchema }).strict();
export type GetSessionSummaryInput = z.input<typeof getSessionSummaryInputSchema>;

const count = z.number().int().nonnegative();
const share = z.number().min(0).max(1).nullable();

export const getSessionSummaryOutputSchema = z.object({
  ratings: count,
  cards: count,
  successRate: share,
  firstAnswers: z.object({ again: count, hard: count, good: count, easy: count, dontKnow: count }),
  helpShare: share,
  durationMs: count,
  averageAnswerMs: count.nullable(),
  newCards: count,
  reviewCards: count,
  repeats: count,
});
export type GetSessionSummaryOutput = z.infer<typeof getSessionSummaryOutputSchema>;

/** Summary of the session that started at `since`, computed from the log (SPEC §6). */
export async function getSessionSummary(
  dependencies: Pick<
    SessionDependencies,
    'reviewLog' | 'cardStateRepository' | 'settingsRepository' | 'userId'
  >,
  input: GetSessionSummaryInput,
): Promise<GetSessionSummaryOutput> {
  const { since } = getSessionSummaryInputSchema.parse(input);
  const [events, states, settings] = await Promise.all([
    dependencies.reviewLog.listSince(since),
    dependencies.cardStateRepository.list(),
    dependencies.settingsRepository.get(dependencies.userId),
  ]);
  const ratings = events.filter((event): event is RatingEvent => event.type === 'rating');
  return getSessionSummaryOutputSchema.parse(
    summarizeSession(ratings, {
      since,
      hardCountsAsKnown: hardCountsAsKnown(settings ?? DEFAULT_SETTINGS_VALUES),
      states,
    }),
  );
}
