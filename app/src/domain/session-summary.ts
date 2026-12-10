import type { Timestamp } from './record';
import type { RatingEvent } from './review-event';
import type { CardState } from './scheduling';

export interface FirstAnswers {
  again: number;
  hard: number;
  good: number;
  easy: number;
  /** "Don't know" is stored as Again but counted on its own here. */
  dontKnow: number;
}

export interface SessionSummary {
  /** Ratings given in the session, repeats included. */
  ratings: number;
  /** Different cards studied. */
  cards: number;
  /** Share of cards known at the first answer; null without ratings. */
  successRate: number | null;
  /** First answer per card. */
  firstAnswers: FirstAnswers;
  /** Share of cards whose first answer came after help (furigana included); null without ratings. */
  helpShare: number | null;
  /** From the session start to the last rating. */
  durationMs: number;
  /** Mean time from showing a card to rating it; null without ratings. */
  averageAnswerMs: number | null;
  /** Cards studied for the first time, cards reviewed, and ratings of cards seen before. */
  newCards: number;
  reviewCards: number;
  repeats: number;
}

export interface SummaryOptions {
  since: Timestamp;
  /** Whether Hard as the first answer counts as known (setting, default on). */
  hardCountsAsKnown: boolean;
  /** Current card states, to tell new cards from reviews. */
  states: readonly CardState[];
}

/** Summary of a session from its rating events (ADR 0010); nothing is stored. */
export function summarizeSession(
  events: readonly RatingEvent[],
  options: SummaryOptions,
): SessionSummary {
  const sorted = events.toSorted((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const firstAnswer = new Map<string, RatingEvent>();
  const ratingsOf = new Map<string, number>();
  for (const event of sorted) {
    if (!firstAnswer.has(event.cardId)) firstAnswer.set(event.cardId, event);
    ratingsOf.set(event.cardId, (ratingsOf.get(event.cardId) ?? 0) + 1);
  }
  const firsts = [...firstAnswer.values()];
  const cards = firsts.length;
  const share = (count: number) => (cards === 0 ? null : count / cards);

  const firstAnswers: FirstAnswers = { again: 0, hard: 0, good: 0, easy: 0, dontKnow: 0 };
  for (const event of firsts) {
    if (event.dontKnow) firstAnswers.dontKnow += 1;
    else firstAnswers[event.rating] += 1;
  }
  const known =
    firstAnswers.good + firstAnswers.easy + (options.hardCountsAsKnown ? firstAnswers.hard : 0);

  // A card is new in this session if every rating it ever got happened in this session.
  const repsOf = new Map(options.states.map((state) => [state.cardId, state.reps]));
  const newCards = [...ratingsOf].filter(
    ([cardId, count]) => count >= (repsOf.get(cardId) ?? count),
  ).length;

  const last = sorted.at(-1);
  const totalAnswerMs = sorted.reduce((sum, event) => sum + event.answerDurationMs, 0);
  return {
    ratings: sorted.length,
    cards,
    successRate: share(known),
    firstAnswers,
    helpShare: share(firsts.filter((event) => event.helpStagesUsed > 0).length),
    durationMs: last ? Math.max(0, Date.parse(last.occurredAt) - Date.parse(options.since)) : 0,
    averageAnswerMs: sorted.length === 0 ? null : Math.round(totalAnswerMs / sorted.length),
    newCards,
    reviewCards: cards - newCards,
    repeats: sorted.length - cards,
  };
}
