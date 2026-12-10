import { describe, expect, it } from 'vitest';
import { summarizeSession, type SummaryOptions } from './session-summary';
import { rating, state } from './testing/session';

const OPTIONS: SummaryOptions = {
  since: '2026-12-10T08:50:00.000Z',
  hardCountsAsKnown: true,
  states: [],
};

describe('summarizeSession', () => {
  it('has no rates without ratings', () => {
    expect(summarizeSession([], OPTIONS)).toEqual({
      ratings: 0,
      cards: 0,
      successRate: null,
      firstAnswers: { again: 0, hard: 0, good: 0, easy: 0, dontKnow: 0 },
      helpShare: null,
      durationMs: 0,
      averageAnswerMs: null,
      newCards: 0,
      reviewCards: 0,
      repeats: 0,
    });
  });

  const events = [
    rating(1, 1, { rating: 'again', occurredAt: '2026-12-10T09:00:00.000Z' }),
    rating(2, 1, { rating: 'good', occurredAt: '2026-12-10T09:05:00.000Z' }),
    rating(3, 2, { rating: 'hard', helpStagesUsed: 1, occurredAt: '2026-12-10T09:01:00.000Z' }),
    rating(4, 3, { rating: 'easy', occurredAt: '2026-12-10T09:02:00.000Z' }),
    rating(5, 4, { rating: 'again', dontKnow: true, occurredAt: '2026-12-10T09:03:00.000Z' }),
  ];

  it('judges each card by its first answer, Hard counting as known by default', () => {
    const summary = summarizeSession(events, OPTIONS);
    expect(summary).toMatchObject({ ratings: 5, cards: 4, successRate: 0.5, repeats: 1 });
    expect(summary.firstAnswers).toEqual({ again: 1, hard: 1, good: 0, easy: 1, dontKnow: 1 });
  });

  it('does not count Hard as known when the setting is off', () => {
    expect(summarizeSession(events, { ...OPTIONS, hardCountsAsKnown: false }).successRate).toBe(
      0.25,
    );
  });

  it('reports the share of cards answered after help', () => {
    expect(summarizeSession(events, OPTIONS).helpShare).toBe(0.25);
  });

  it('measures the session from its start to the last rating and the mean answer time', () => {
    const timed = [
      rating(1, 1, { answerDurationMs: 2000, occurredAt: '2026-12-10T09:00:00.000Z' }),
      rating(2, 2, { answerDurationMs: 5000, occurredAt: '2026-12-10T09:10:00.000Z' }),
    ];
    const summary = summarizeSession(timed, OPTIONS);
    expect(summary.durationMs).toBe(20 * 60 * 1000);
    expect(summary.averageAnswerMs).toBe(3500);
  });

  it('tells new cards from reviews by the ratings a card had before the session', () => {
    const summary = summarizeSession(events, {
      ...OPTIONS,
      states: [
        state(1, { reps: 2 }),
        state(2, { reps: 5 }),
        state(3, { reps: 1 }),
        state(4, { reps: 1 }),
      ],
    });
    expect(summary.newCards).toBe(3);
    expect(summary.reviewCards).toBe(1);
  });

  it('uses the earliest answer even if events come unsorted', () => {
    const unsorted = [
      rating(2, 1, { rating: 'good', occurredAt: '2026-12-10T09:05:00.000Z' }),
      rating(1, 1, { rating: 'again', occurredAt: '2026-12-10T09:00:00.000Z' }),
    ];
    expect(summarizeSession(unsorted, OPTIONS).successRate).toBe(0);
    expect(summarizeSession(unsorted, OPTIONS).durationMs).toBe(15 * 60 * 1000);
  });
});
