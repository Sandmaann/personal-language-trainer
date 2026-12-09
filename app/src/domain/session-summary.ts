import type { RatingEvent } from './review-event';

export interface SessionSummary {
  /** Ratings given in the session, repeats included. */
  ratings: number;
  /** Different cards studied. */
  cards: number;
  /** Share of cards whose first answer was not Again ("don't know" counts as Again); null without ratings. */
  successRate: number | null;
}

/** Summary of a session from its rating events (ADR 0010); nothing is stored. */
export function summarizeSession(events: readonly RatingEvent[]): SessionSummary {
  const firstAnswer = new Map<string, RatingEvent>();
  for (const event of events.toSorted((a, b) => a.occurredAt.localeCompare(b.occurredAt))) {
    if (!firstAnswer.has(event.cardId)) firstAnswer.set(event.cardId, event);
  }
  const cards = firstAnswer.size;
  const known = [...firstAnswer.values()].filter((event) => event.rating !== 'again').length;
  return { ratings: events.length, cards, successRate: cards === 0 ? null : known / cards };
}
