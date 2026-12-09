import { z } from 'zod';
import { timestampSchema } from '../../domain/record';
import type { RatingEvent } from '../../domain/review-event';
import { summarizeSession } from '../../domain/session-summary';
import type { SessionDependencies } from './dependencies';

export const getSessionSummaryInputSchema = z.object({ since: timestampSchema }).strict();
export type GetSessionSummaryInput = z.input<typeof getSessionSummaryInputSchema>;

export const getSessionSummaryOutputSchema = z.object({
  ratings: z.number().int().nonnegative(),
  cards: z.number().int().nonnegative(),
  successRate: z.number().min(0).max(1).nullable(),
});
export type GetSessionSummaryOutput = z.infer<typeof getSessionSummaryOutputSchema>;

/** Summary of the session that started at `since`, computed from the log (SPEC §6). */
export async function getSessionSummary(
  dependencies: Pick<SessionDependencies, 'reviewLog'>,
  input: GetSessionSummaryInput,
): Promise<GetSessionSummaryOutput> {
  const { since } = getSessionSummaryInputSchema.parse(input);
  const events = await dependencies.reviewLog.listSince(since);
  const ratings = events.filter((event): event is RatingEvent => event.type === 'rating');
  return getSessionSummaryOutputSchema.parse(summarizeSession(ratings));
}
