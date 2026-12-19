import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { REVIEW_EVENT_SCHEMA_VERSION, type Rating, type ReviewEvent } from './review-event';
import {
  allowedRatings,
  cardStateSchema,
  createScheduler,
  matchesLog,
  rebuildCardState,
  type CardState,
  type Scheduler,
} from './scheduling';

const CARD = {
  id: '5d1e2c3b-4a59-4f6e-8d7c-1b2a3c4d5e6f',
  createdAt: '2026-12-10T08:00:00.000Z',
};
const OTHER_CARD_ID = '6e2f3d4c-5b6a-4a7f-9e8d-2c3b4d5e6f70';

let scheduler: Scheduler;

beforeAll(async () => {
  scheduler = await createScheduler();
});

let eventCount = 0;
function event(
  occurredAt: string,
  fields: { rating: Rating } | { refresh: 'knew' | 'didnt-know' },
  cardId = CARD.id,
): ReviewEvent {
  eventCount += 1;
  const base = {
    id: `0b6f3a52-6f8e-4a51-9d3c-${eventCount.toString().padStart(12, '0')}`,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: occurredAt,
    updatedAt: occurredAt,
    cardId,
    occurredAt,
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
  };
  return 'rating' in fields
    ? {
        ...base,
        type: 'rating',
        rating: fields.rating,
        dontKnow: false,
        helpStagesUsed: 0,
        answerDurationMs: 3000,
      }
    : { ...base, type: 'refresh', result: fields.refresh };
}

/** Rates the card step by step, each time when it is due, like a learner would. */
function rateInOrder(ratings: readonly Rating[]): { state: CardState; events: ReviewEvent[] } {
  let state = scheduler.initialState(CARD.id, CARD.createdAt);
  const events: ReviewEvent[] = [];
  for (const rating of ratings) {
    const at = state.due;
    events.push(event(at, { rating }));
    state = scheduler.applyRating(state, rating, at);
  }
  return { state, events };
}

describe('allowedRatings', () => {
  it('allows every rating without help', () => {
    expect(allowedRatings(0)).toEqual(['again', 'hard', 'good', 'easy']);
  });

  it.each([1, 2])('allows at most Hard after %i help stages', (helpStagesUsed) => {
    expect(allowedRatings(helpStagesUsed)).toEqual(['again', 'hard']);
  });
});

describe('initialState', () => {
  it('starts a new card that is due right away', () => {
    expect(scheduler.initialState(CARD.id, CARD.createdAt)).toMatchObject({
      cardId: CARD.id,
      due: CARD.createdAt,
      lastReview: null,
      phase: 'new',
      reps: 0,
      lapses: 0,
    });
  });

  it('returns a valid state', () => {
    expect(cardStateSchema.safeParse(scheduler.initialState(CARD.id, CARD.createdAt)).success).toBe(
      true,
    );
  });
});

describe('applyRating', () => {
  const now = CARD.createdAt;
  const fresh = (): CardState => scheduler.initialState(CARD.id, now);

  it('brings a new card back within minutes after Again', () => {
    const state = scheduler.applyRating(fresh(), 'again', now);
    expect(state).toMatchObject({ phase: 'learning', reps: 1, lastReview: now });
    expect(Date.parse(state.due) - Date.parse(now)).toBe(60_000);
  });

  it('schedules a new card days ahead after Good', () => {
    const state = scheduler.applyRating(fresh(), 'good', now);
    expect(state.phase).toBe('review');
    expect(state.due).toBe('2026-12-14T08:00:00.000Z');
  });

  it('schedules later for a better rating', () => {
    const due = (rating: Rating) => Date.parse(scheduler.applyRating(fresh(), rating, now).due);
    expect(due('again')).toBeLessThan(due('hard'));
    expect(due('hard')).toBeLessThan(due('good'));
    expect(due('good')).toBeLessThan(due('easy'));
  });

  it('counts a lapse when a review card is forgotten', () => {
    const { state } = rateInOrder(['good', 'good', 'again']);
    expect(state).toMatchObject({ phase: 'relearning', lapses: 1, reps: 3 });
  });

  it('takes the time since the last review into account', () => {
    const reviewed = scheduler.applyRating(fresh(), 'good', now);
    const early = scheduler.applyRating(reviewed, 'good', '2026-12-11T08:00:00.000Z');
    const onTime = scheduler.applyRating(reviewed, 'good', reviewed.due);
    expect(early.stability).toBeLessThan(onTime.stability);
  });

  it('does not change the state it was given', () => {
    const state = fresh();
    const copy = { ...state };
    scheduler.applyRating(state, 'good', now);
    expect(state).toEqual(copy);
  });

  it('returns states that survive a JSON round trip', () => {
    const { state } = rateInOrder(['good', 'hard']);
    const stored = cardStateSchema.parse(JSON.parse(JSON.stringify(state)));
    const at = stored.due;
    expect(scheduler.applyRating(stored, 'good', at)).toEqual(
      scheduler.applyRating(state, 'good', at),
    );
  });

  it('schedules the same way with a second scheduler instance', async () => {
    const other = await createScheduler();
    const state = fresh();
    expect(other.applyRating(state, 'good', now)).toEqual(
      scheduler.applyRating(state, 'good', now),
    );
  });
});

describe('rebuildCardState', () => {
  it('returns a new card without events', () => {
    expect(rebuildCardState(scheduler, CARD, [])).toEqual(
      scheduler.initialState(CARD.id, CARD.createdAt),
    );
  });

  it('rebuilds exactly the state reached rating by rating', () => {
    const { state, events } = rateInOrder(['good', 'good', 'again', 'hard', 'good', 'easy']);
    expect(rebuildCardState(scheduler, CARD, events)).toEqual(state);
  });

  it('replays events in time order, whatever order they come in', () => {
    const { state, events } = rateInOrder(['good', 'again', 'good']);
    expect(rebuildCardState(scheduler, CARD, events.toReversed())).toEqual(state);
  });

  it('ignores refresh events', () => {
    const { state, events } = rateInOrder(['good', 'good']);
    const withRefresh = [
      ...events,
      event('2026-12-11T09:00:00.000Z', { refresh: 'didnt-know' }),
      event('2026-12-12T09:00:00.000Z', { refresh: 'knew' }),
    ];
    expect(rebuildCardState(scheduler, CARD, withRefresh)).toEqual(state);
  });

  it("ignores other cards' events", () => {
    const { state, events } = rateInOrder(['good']);
    const mixed = [
      ...events,
      event('2026-12-10T09:00:00.000Z', { rating: 'again' }, OTHER_CARD_ID),
    ];
    expect(rebuildCardState(scheduler, CARD, mixed)).toEqual(state);
  });
});

describe('matchesLog', () => {
  it('accepts a state that counts every rating up to the last one', () => {
    const { state, events } = rateInOrder(['good', 'again']);
    const withRefresh = [...events, event('2026-12-20T09:00:00.000Z', { refresh: 'knew' })];
    expect(matchesLog(state, withRefresh)).toBe(true);
  });

  it('accepts the initial state without events', () => {
    expect(matchesLog(scheduler.initialState(CARD.id, CARD.createdAt), [])).toBe(true);
  });

  it('rejects a missing state', () => {
    expect(matchesLog(undefined, [])).toBe(false);
  });

  it('rejects a state that misses the last rating', () => {
    const before = rateInOrder(['good']);
    const after = rateInOrder(['good', 'good']);
    expect(matchesLog(before.state, after.events)).toBe(false);
  });

  it('rejects a state with the right count but another last review', () => {
    const { state, events } = rateInOrder(['good']);
    const moved = events.map((item) => ({ ...item, occurredAt: '2026-12-10T09:30:00.000Z' }));
    expect(matchesLog(state, moved)).toBe(false);
  });
});
