import { describe, expect, it } from 'vitest';
import { entryProgress, type EntryProgressInput } from './entry-progress';
import { REVIEW_EVENT_SCHEMA_VERSION, type RefreshEvent } from './review-event';
import { card, id, rating, state } from './testing/session';

const ENTRY = id(1000);
const STUDY_DAY = { start: '2026-12-10T03:00:00.000Z', end: '2026-12-11T03:00:00.000Z' };
const forward = card(1, { entryId: ENTRY, cardType: 'word-forward' });
const backward = card(2, { entryId: ENTRY, cardType: 'word-backward' });

function progress(overrides: Partial<EntryProgressInput>) {
  return entryProgress({
    cards: [forward],
    states: [],
    events: [],
    studyDay: STUDY_DAY,
    hardCountsAsKnown: true,
    ...overrides,
  });
}

describe('entryProgress', () => {
  it('is new without ratings or states', () => {
    expect(progress({})).toEqual({
      status: 'new',
      reviews: 0,
      successRate: null,
      nextDue: null,
      dueToday: false,
      cards: [
        {
          cardId: forward.id,
          cardType: 'word-forward',
          suspended: false,
          status: 'new',
          reviews: 0,
          successRate: null,
          nextDue: null,
          dueToday: false,
        },
      ],
    });
  });

  it('treats a stored new-phase state like a missing one', () => {
    expect(progress({ states: [state(1, { phase: 'new' })] })).toMatchObject({
      status: 'new',
      nextDue: null,
    });
  });

  describe('with one card', () => {
    it.each([
      ['learning', 'learning'],
      ['relearning', 'learning'],
      ['review', 'learned'],
    ] as const)('maps the %s phase to %s', (phase, status) => {
      expect(progress({ states: [state(1, { phase })] }).status).toBe(status);
    });

    it('counts every rating, repeats included, and the share known', () => {
      const result = progress({
        states: [state(1)],
        events: [
          rating(1, 1, { rating: 'again' }),
          rating(2, 1, { rating: 'good' }),
          rating(3, 1, { rating: 'easy' }),
          rating(4, 1, { rating: 'hard' }),
        ],
      });
      expect(result).toMatchObject({ reviews: 4, successRate: 0.75 });
    });

    it('does not count Hard as known when the setting is off', () => {
      const result = progress({
        states: [state(1)],
        events: [rating(1, 1, { rating: 'hard' }), rating(2, 1, { rating: 'good' })],
        hardCountsAsKnown: false,
      });
      expect(result.successRate).toBe(0.5);
    });

    it('never counts "don\'t know" as known', () => {
      const result = progress({
        states: [state(1)],
        events: [rating(1, 1, { rating: 'again', dontKnow: true }), rating(2, 1)],
      });
      expect(result.successRate).toBe(0.5);
    });

    it('ignores refresh events', () => {
      const refresh: RefreshEvent = {
        ...rating(2, 1),
        type: 'refresh',
        result: 'knew',
        eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
      };
      const result = progress({ states: [state(1)], events: [rating(1, 1), refresh] });
      expect(result).toMatchObject({ reviews: 1, successRate: 1 });
    });

    it('ignores events of other cards', () => {
      expect(progress({ events: [rating(1, 99)] }).reviews).toBe(0);
    });

    it('is due today before the study day ends and not from its end on', () => {
      const before = progress({ states: [state(1, { due: '2026-12-11T02:59:59.999Z' })] });
      const atEnd = progress({ states: [state(1, { due: '2026-12-11T03:00:00.000Z' })] });
      expect(before).toMatchObject({ nextDue: '2026-12-11T02:59:59.999Z', dueToday: true });
      expect(atEnd).toMatchObject({ nextDue: '2026-12-11T03:00:00.000Z', dueToday: false });
    });
  });

  describe('with several cards', () => {
    it('is learned only when every active card is learned', () => {
      const states = [state(1), state(2)];
      expect(progress({ cards: [forward, backward], states }).status).toBe('learned');
    });

    it.each([
      ['a new card', state(2, { phase: 'new' })],
      ['a missing state', undefined],
      ['a card in learning', state(2, { phase: 'learning' })],
      ['a lapsed card', state(2, { phase: 'relearning', lapses: 1 })],
    ])('is learning when one card is learned and the other has %s', (_, second) => {
      const states = second === undefined ? [state(1)] : [state(1), second];
      expect(progress({ cards: [forward, backward], states }).status).toBe('learning');
    });

    it('is learning when one card is rated and the other is still new', () => {
      const states = [state(1, { phase: 'learning' })];
      expect(progress({ cards: [forward, backward], states }).status).toBe('learning');
    });

    it('combines ratings of all cards and takes the earliest due date of rated cards', () => {
      const result = progress({
        cards: [forward, backward],
        states: [
          state(1, { due: '2026-12-20T08:00:00.000Z' }),
          state(2, { due: '2026-12-15T08:00:00.000Z' }),
        ],
        events: [rating(1, 1), rating(2, 2, { rating: 'again' })],
      });
      expect(result).toMatchObject({
        reviews: 2,
        successRate: 0.5,
        nextDue: '2026-12-15T08:00:00.000Z',
        dueToday: false,
      });
    });

    it('ignores the due date of a card that is still new', () => {
      const result = progress({
        cards: [forward, backward],
        states: [
          state(1, { due: '2026-12-20T08:00:00.000Z' }),
          state(2, { phase: 'new', due: '2026-12-01T08:00:00.000Z' }),
        ],
      });
      expect(result.nextDue).toBe('2026-12-20T08:00:00.000Z');
    });

    it('reports each card on its own, in the given order', () => {
      const result = progress({
        cards: [backward, forward],
        states: [state(1), state(2, { phase: 'learning' })],
        events: [rating(1, 1), rating(2, 2, { rating: 'again' })],
      });
      expect(result.cards).toMatchObject([
        { cardId: backward.id, cardType: 'word-backward', status: 'learning', reviews: 1 },
        { cardId: forward.id, cardType: 'word-forward', status: 'learned', successRate: 1 },
      ]);
    });
  });

  describe('with a suspended card', () => {
    const suspended = { ...backward, suspended: true };
    const input = {
      cards: [forward, suspended],
      states: [state(1), state(2, { phase: 'relearning', due: '2026-12-10T05:00:00.000Z' })],
      events: [rating(1, 1), rating(2, 2, { rating: 'again' })],
    };

    it('leaves it out of the combined values', () => {
      expect(progress(input)).toMatchObject({
        status: 'learned',
        reviews: 1,
        successRate: 1,
        nextDue: '2026-12-10T08:00:00.000Z',
      });
    });

    it('still reports its own values, marked as suspended', () => {
      expect(progress(input).cards[1]).toEqual({
        cardId: suspended.id,
        cardType: 'word-backward',
        suspended: true,
        status: 'learning',
        reviews: 1,
        successRate: 0,
        nextDue: '2026-12-10T05:00:00.000Z',
        dueToday: true,
      });
    });

    it('is new when every card is suspended', () => {
      expect(
        progress({ ...input, cards: [{ ...forward, suspended: true }, suspended] }),
      ).toMatchObject({
        status: 'new',
        reviews: 0,
        successRate: null,
        nextDue: null,
      });
    });
  });
});
