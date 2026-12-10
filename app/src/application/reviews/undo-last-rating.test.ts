import { beforeAll, describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import type { Card } from '../../domain/card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { REVIEW_EVENT_SCHEMA_VERSION, type RefreshEvent } from '../../domain/review-event';
import { createScheduler, rebuildCardState, type Scheduler } from '../../domain/scheduling';
import type { ReviewDependencies } from './dependencies';
import { rateCard, type RateCardInput } from './rate-card';
import { undoLastRating } from './undo-last-rating';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}

function card(n: number): Card {
  return {
    id: uuid(n),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    entryId: uuid(n + 100),
    cardType: 'word-forward',
    exerciseVariant: '1',
  };
}

const SESSION_START = '2026-12-10T08:00:00.000Z';

let scheduler: Scheduler;
beforeAll(async () => {
  scheduler = await createScheduler();
});

async function setup(overrides: Partial<ReviewDependencies> = {}) {
  const cardRepository = createInMemoryCardRepository();
  await cardRepository.save(card(1));
  await cardRepository.save(card(2));
  const clock = createFixedClock(SESSION_START);
  const dependencies: ReviewDependencies = {
    cardRepository,
    cardStateRepository: createInMemoryCardStateRepository(),
    reviewLog: createInMemoryReviewLog(),
    clock,
    idGenerator: createSequentialIdGenerator(),
    scheduler: Promise.resolve(scheduler),
    ...overrides,
  };
  const rate = async (n: number, at: string, answer: RateCardInput['answer'] = 'good') => {
    clock.set(at);
    const result = await rateCard(dependencies, {
      cardId: uuid(n),
      answer,
      helpStagesUsed: 0,
      answerDurationMs: 2000,
    });
    expect(result.ok).toBe(true);
  };
  return { dependencies, rate };
}

describe('undoLastRating', () => {
  it('deletes the latest rating of the session and returns its card', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-10T08:01:00.000Z');
    await rate(2, '2026-12-10T08:02:00.000Z', 'again');

    const result = await undoLastRating(dependencies, { since: SESSION_START });

    expect(result).toEqual({ ok: true, cardId: uuid(2) });
    expect(await dependencies.reviewLog.listByCard(uuid(2))).toEqual([]);
    expect(await dependencies.reviewLog.listByCard(uuid(1))).toHaveLength(1);
  });

  it('rebuilds the card state from the remaining log', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-10T08:01:00.000Z', 'again');
    await rate(1, '2026-12-10T08:03:00.000Z', 'good');

    await undoLastRating(dependencies, { since: SESSION_START });

    const events = await dependencies.reviewLog.listByCard(uuid(1));
    expect(events).toHaveLength(1);
    expect(await dependencies.cardStateRepository.get(uuid(1))).toEqual(
      rebuildCardState(scheduler, card(1), events),
    );
  });

  it('turns a card rated once back into a new card', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-10T08:01:00.000Z');

    await undoLastRating(dependencies, { since: SESSION_START });

    const state = await dependencies.cardStateRepository.get(uuid(1));
    expect(state).toEqual(scheduler.initialState(uuid(1), card(1).createdAt));
    expect(state?.phase).toBe('new');
  });

  it('undoes one rating after another, back to the session start', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-09T09:00:00.000Z');
    await rate(1, '2026-12-10T08:01:00.000Z');
    await rate(2, '2026-12-10T08:02:00.000Z');

    expect(await undoLastRating(dependencies, { since: SESSION_START })).toEqual({
      ok: true,
      cardId: uuid(2),
    });
    expect(await undoLastRating(dependencies, { since: SESSION_START })).toEqual({
      ok: true,
      cardId: uuid(1),
    });
    expect(await undoLastRating(dependencies, { since: SESSION_START })).toEqual({
      ok: false,
      error: 'nothing-to-undo',
    });
    // The rating from the day before belongs to an earlier session and stays.
    expect(await dependencies.reviewLog.listByCard(uuid(1))).toHaveLength(1);
  });

  it('never undoes a refresh event', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-10T08:01:00.000Z');
    const refresh: RefreshEvent = {
      id: uuid(900),
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-10T08:05:00.000Z',
      updatedAt: '2026-12-10T08:05:00.000Z',
      cardId: uuid(2),
      occurredAt: '2026-12-10T08:05:00.000Z',
      eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
      type: 'refresh',
      result: 'knew',
    };
    await dependencies.reviewLog.append(refresh);

    expect(await undoLastRating(dependencies, { since: SESSION_START })).toEqual({
      ok: true,
      cardId: uuid(1),
    });
    expect(await dependencies.reviewLog.listByCard(uuid(2))).toEqual([refresh]);
  });

  it('changes nothing when the scheduler failed to load', async () => {
    const { dependencies, rate } = await setup();
    await rate(1, '2026-12-10T08:01:00.000Z');
    const failing = Promise.reject(new Error('load failed'));
    failing.catch(() => undefined);

    const result = await undoLastRating(
      { ...dependencies, scheduler: failing },
      { since: SESSION_START },
    );

    expect(result).toEqual({ ok: false, error: 'scheduler-unavailable' });
    expect(await dependencies.reviewLog.listByCard(uuid(1))).toHaveLength(1);
  });

  it('reports nothing to undo in a session without ratings', async () => {
    const { dependencies } = await setup();
    expect(await undoLastRating(dependencies, { since: SESSION_START })).toEqual({
      ok: false,
      error: 'nothing-to-undo',
    });
  });

  it('rejects input that is not a timestamp', async () => {
    const { dependencies } = await setup();
    await expect(undoLastRating(dependencies, { since: 'yesterday' })).rejects.toThrow();
  });
});
