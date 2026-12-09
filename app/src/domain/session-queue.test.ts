import { describe, expect, it } from 'vitest';
import { buildSessionQueue, type SessionQueueInput } from './session-queue';
import { card, id, rating, state } from './testing/session';

const STUDY_DAY = { start: '2026-12-10T04:00:00.000Z', end: '2026-12-11T04:00:00.000Z' };
const NOW = '2026-12-10T10:00:00.000Z';

function queue(overrides: Partial<SessionQueueInput>): string[] {
  return buildSessionQueue({
    cards: [],
    states: [],
    ratingsToday: [],
    now: NOW,
    studyDay: STUDY_DAY,
    newCardsPerDay: 10,
    ...overrides,
  });
}

describe('buildSessionQueue', () => {
  it('puts due reviews first, earliest due first, then new cards', () => {
    expect(
      queue({
        cards: [card(1), card(2), card(3)],
        states: [
          state(2, { due: '2026-12-10T09:00:00.000Z' }),
          state(3, { due: '2026-12-08T09:00:00.000Z' }),
        ],
      }),
    ).toEqual([id(3), id(2), id(1)]);
  });

  it('includes reviews due later today but not tomorrow', () => {
    expect(
      queue({
        cards: [card(1), card(2)],
        states: [
          state(1, { due: '2026-12-11T03:59:00.000Z' }),
          state(2, { due: '2026-12-11T04:00:00.000Z' }),
        ],
      }),
    ).toEqual([id(1)]);
  });

  it('takes new cards oldest first, up to the daily limit', () => {
    const cards = [
      card(1, { createdAt: '2026-12-03T08:00:00.000Z' }),
      card(2, { createdAt: '2026-12-01T08:00:00.000Z' }),
      card(3, { createdAt: '2026-12-02T08:00:00.000Z' }),
    ];
    expect(queue({ cards, newCardsPerDay: 2 })).toEqual([id(2), id(3)]);
    expect(queue({ cards, newCardsPerDay: 0 })).toEqual([]);
  });

  it('counts new cards started earlier today against the limit', () => {
    const cards = [card(1), card(2), card(3)];
    const startedToday = state(1, { phase: 'review', reps: 1, due: '2026-12-14T08:00:00.000Z' });
    const reviewedBefore = state(9, { reps: 4 });
    expect(
      queue({
        cards: [...cards, card(9)],
        states: [startedToday, { ...reviewedBefore, due: '2026-12-15T08:00:00.000Z' }],
        ratingsToday: [rating(1, 1), rating(2, 9)],
        newCardsPerDay: 2,
      }),
    ).toEqual([id(2)]);
  });

  it('does not count a card reviewed on earlier days as new today', () => {
    expect(
      queue({
        cards: [card(1), card(2), card(9)],
        states: [state(9, { reps: 4, due: '2026-12-15T08:00:00.000Z' })],
        ratingsToday: [rating(1, 9)],
        newCardsPerDay: 2,
      }),
    ).toEqual([id(1), id(2)]);
  });

  it('does not count an unrated card with a stored new state against the limit', () => {
    expect(
      queue({
        cards: [card(1), card(2)],
        states: [state(1, { phase: 'new', reps: 0 })],
        newCardsPerDay: 2,
      }),
    ).toEqual([id(1), id(2)]);
  });

  it('brings "Again" cards back at the end while they are due today', () => {
    const again = state(1, { phase: 'relearning', due: '2026-12-10T10:10:00.000Z', reps: 4 });
    expect(
      queue({
        cards: [card(1), card(2)],
        states: [again],
        ratingsToday: [rating(1, 1, { rating: 'again' })],
      }),
    ).toEqual([id(2), id(1)]);
  });

  it('does not bring a card back once it is due on a later day', () => {
    const good = state(1, { phase: 'review', due: '2026-12-14T08:00:00.000Z', reps: 4 });
    expect(queue({ cards: [card(1)], states: [good], ratingsToday: [rating(1, 1)] })).toEqual([]);
  });

  it('orders learning cards by due time', () => {
    expect(
      queue({
        cards: [card(1), card(2)],
        states: [
          state(1, { phase: 'learning', due: '2026-12-10T11:00:00.000Z' }),
          state(2, { phase: 'learning', due: '2026-12-10T10:01:00.000Z' }),
        ],
      }),
    ).toEqual([id(2), id(1)]);
  });

  it('never shows two cards of the same entry on the same day', () => {
    const entry = id(1000);
    const forward = card(1, { entryId: entry });
    const backward = card(2, { entryId: entry });
    expect(queue({ cards: [forward, backward] })).toEqual([id(1)]);
  });

  it('leaves out a sibling of a card rated today, but keeps the rated card itself', () => {
    const entry = id(1000);
    const forward = card(1, { entryId: entry });
    const backward = card(2, { entryId: entry });
    expect(
      queue({
        cards: [forward, backward],
        states: [
          state(1, { phase: 'learning', due: '2026-12-10T10:05:00.000Z', reps: 1 }),
          state(2, { due: '2026-12-09T08:00:00.000Z' }),
        ],
        ratingsToday: [rating(1, 1, { rating: 'again' })],
      }),
    ).toEqual([id(1)]);
  });

  it('fills the new-card limit past siblings that are left out', () => {
    const entry = id(1000);
    const cards = [
      card(1, { entryId: entry, createdAt: '2026-12-01T08:00:00.000Z' }),
      card(2, { entryId: entry, createdAt: '2026-12-01T08:00:00.000Z' }),
      card(3, { createdAt: '2026-12-02T08:00:00.000Z' }),
    ];
    expect(queue({ cards, newCardsPerDay: 2 })).toEqual([id(1), id(3)]);
  });

  it('ignores ratings of cards it does not know', () => {
    expect(queue({ cards: [card(1)], ratingsToday: [rating(1, 99)] })).toEqual([id(1)]);
  });
});
