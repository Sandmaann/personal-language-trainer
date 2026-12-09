import { describe, expect, it } from 'vitest';
import { summarizeSession } from './session-summary';
import { rating } from './testing/session';

describe('summarizeSession', () => {
  it('has no success rate without ratings', () => {
    expect(summarizeSession([])).toEqual({ ratings: 0, cards: 0, successRate: null });
  });

  it('counts every rating and judges each card by its first answer', () => {
    const events = [
      rating(1, 1, { rating: 'again', occurredAt: '2026-12-10T09:00:00.000Z' }),
      rating(2, 1, { rating: 'good', occurredAt: '2026-12-10T09:05:00.000Z' }),
      rating(3, 2, { rating: 'hard', occurredAt: '2026-12-10T09:01:00.000Z' }),
      rating(4, 3, { rating: 'easy', occurredAt: '2026-12-10T09:02:00.000Z' }),
      rating(5, 4, { rating: 'again', dontKnow: true, occurredAt: '2026-12-10T09:03:00.000Z' }),
    ];
    expect(summarizeSession(events)).toEqual({ ratings: 5, cards: 4, successRate: 0.5 });
  });

  it('uses the earliest answer even if events come unsorted', () => {
    const events = [
      rating(2, 1, { rating: 'good', occurredAt: '2026-12-10T09:05:00.000Z' }),
      rating(1, 1, { rating: 'again', occurredAt: '2026-12-10T09:00:00.000Z' }),
    ];
    expect(summarizeSession(events).successRate).toBe(0);
  });
});
