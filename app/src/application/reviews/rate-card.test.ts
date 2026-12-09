import { beforeAll, describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import type { Card } from '../../domain/card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import {
  MAX_ANSWER_DURATION_MS,
  REVIEW_EVENT_SCHEMA_VERSION,
  type RatingEvent,
} from '../../domain/review-event';
import {
  createScheduler,
  rebuildCardState,
  type CardState,
  type Scheduler,
} from '../../domain/scheduling';
import type { CardStateRepository } from '../ports/card-state-repository';
import type { ReviewDependencies } from './dependencies';
import { rateCard, type RateCardInput } from './rate-card';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}

const CARD: Card = {
  id: uuid(500),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  entryId: uuid(600),
  cardType: 'word-forward',
  exerciseVariant: '1',
};

function ratingEvent(id: number, overrides: Partial<RatingEvent>): RatingEvent {
  return {
    id: uuid(id),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    cardId: CARD.id,
    occurredAt: '2026-12-01T08:00:00.000Z',
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    type: 'rating',
    rating: 'good',
    dontKnow: false,
    helpStagesUsed: 0,
    answerDurationMs: 3000,
    ...overrides,
  };
}
const NOW = '2026-12-10T08:00:00.000Z';

let scheduler: Scheduler;
beforeAll(async () => {
  scheduler = await createScheduler();
});

async function setup(overrides: Partial<ReviewDependencies> = {}) {
  const cardRepository = createInMemoryCardRepository();
  await cardRepository.save(CARD);
  const dependencies: ReviewDependencies = {
    cardRepository,
    cardStateRepository: createInMemoryCardStateRepository(),
    reviewLog: createInMemoryReviewLog(),
    clock: createFixedClock(NOW),
    idGenerator: createSequentialIdGenerator(),
    scheduler: Promise.resolve(scheduler),
    ...overrides,
  };
  return dependencies;
}

function input(overrides: Partial<RateCardInput> = {}): RateCardInput {
  return {
    cardId: CARD.id,
    answer: 'good',
    helpStagesUsed: 0,
    answerDurationMs: 4200,
    ...overrides,
  };
}

describe('rateCard', () => {
  it('appends exactly one rating event with time, rating, help stages and duration', async () => {
    const dependencies = await setup();

    await rateCard(dependencies, input({ answer: 'hard', helpStagesUsed: 1 }));

    expect(await dependencies.reviewLog.listByCard(CARD.id)).toEqual([
      {
        id: uuid(1),
        userId: CARD.userId,
        languagePair: CARD.languagePair,
        createdAt: NOW,
        updatedAt: NOW,
        cardId: CARD.id,
        occurredAt: NOW,
        eventSchemaVersion: 1,
        type: 'rating',
        rating: 'hard',
        dontKnow: false,
        helpStagesUsed: 1,
        answerDurationMs: 4200,
      },
    ]);
  });

  it('computes the next due date with FSRS and stores the card state', async () => {
    const dependencies = await setup();

    const result = await rateCard(dependencies, input({ answer: 'good' }));

    const expected = scheduler.applyRating(
      scheduler.initialState(CARD.id, CARD.createdAt),
      'good',
      NOW,
    );
    expect(result).toEqual({ ok: true, due: expected.due, phase: 'review' });
    expect(await dependencies.cardStateRepository.get(CARD.id)).toEqual(expected);
  });

  it('continues from the stored card state', async () => {
    const dependencies = await setup();
    const stored: CardState = {
      ...scheduler.initialState(CARD.id, '2026-12-01T08:00:00.000Z'),
      phase: 'review',
      reps: 1,
      lastReview: '2026-12-01T08:00:00.000Z',
      due: '2026-12-09T08:00:00.000Z',
      stability: 8,
      stabilityFast: 6,
      difficulty: 4,
      scheduledDays: 8,
      scheduleStatus: 'review',
    };
    await dependencies.cardStateRepository.save(stored);

    await rateCard(dependencies, input({ answer: 'easy' }));

    expect(await dependencies.cardStateRepository.get(CARD.id)).toEqual(
      scheduler.applyRating(stored, 'easy', NOW),
    );
  });

  it('rebuilds a missing card state from the log before rating', async () => {
    const dependencies = await setup();
    const earlier = [
      ratingEvent(101, { rating: 'good', occurredAt: '2026-12-01T08:00:00.000Z' }),
      ratingEvent(102, { rating: 'again', occurredAt: '2026-12-05T08:00:00.000Z' }),
    ];
    for (const event of earlier) await dependencies.reviewLog.append(event);

    await rateCard(dependencies, input({ answer: 'good' }));

    const rebuilt = rebuildCardState(scheduler, CARD, earlier);
    expect(await dependencies.cardStateRepository.get(CARD.id)).toEqual(
      scheduler.applyRating(rebuilt, 'good', NOW),
    );
  });

  it('keeps the cache equal to a rebuild from the log over several ratings', async () => {
    const dependencies = await setup();
    const clock = createFixedClock(NOW);
    const withClock = { ...dependencies, clock };

    for (const [at, answer] of [
      ['2026-12-10T08:00:00.000Z', 'good'],
      ['2026-12-14T08:00:00.000Z', 'dont-know'],
      ['2026-12-14T08:10:00.000Z', 'hard'],
      ['2026-12-16T08:00:00.000Z', 'easy'],
    ] as const) {
      clock.set(at);
      await rateCard(withClock, input({ answer }));
    }

    expect(await dependencies.cardStateRepository.get(CARD.id)).toEqual(
      rebuildCardState(scheduler, CARD, await dependencies.reviewLog.listByCard(CARD.id)),
    );
  });

  it('stores "don\'t know" as Again with its own flag', async () => {
    const dependencies = await setup();

    await rateCard(dependencies, input({ answer: 'dont-know' }));

    expect(await dependencies.reviewLog.listByCard(CARD.id)).toMatchObject([
      { rating: 'again', dontKnow: true },
    ]);
  });

  it('allows "don\'t know" after help', async () => {
    const dependencies = await setup();
    const result = await rateCard(dependencies, input({ answer: 'dont-know', helpStagesUsed: 2 }));
    expect(result.ok).toBe(true);
  });

  it.each(['good', 'easy'] as const)('refuses %s after help and writes nothing', async (answer) => {
    const dependencies = await setup();

    const result = await rateCard(dependencies, input({ answer, helpStagesUsed: 1 }));

    expect(result).toEqual({ ok: false, error: 'rating-not-allowed' });
    expect(await dependencies.reviewLog.listByCard(CARD.id)).toEqual([]);
    expect(await dependencies.cardStateRepository.get(CARD.id)).toBeUndefined();
  });

  it.each(['again', 'hard'] as const)('allows %s after help', async (answer) => {
    const dependencies = await setup();
    const result = await rateCard(dependencies, input({ answer, helpStagesUsed: 1 }));
    expect(result.ok).toBe(true);
  });

  it('returns an error for an unknown card', async () => {
    const dependencies = await setup();
    const result = await rateCard(dependencies, input({ cardId: uuid(999) }));
    expect(result).toEqual({ ok: false, error: 'card-not-found' });
    expect(await dependencies.reviewLog.listByCard(uuid(999))).toEqual([]);
  });

  it('returns a clear error and writes nothing when the scheduler failed to load', async () => {
    const failed = Promise.reject(new Error('model not loaded'));
    failed.catch(() => undefined);
    const dependencies = await setup({ scheduler: failed });

    const result = await rateCard(dependencies, input());

    expect(result).toEqual({ ok: false, error: 'scheduler-unavailable' });
    expect(await dependencies.reviewLog.listByCard(CARD.id)).toEqual([]);
  });

  it('caps the answer duration at one hour', async () => {
    const dependencies = await setup();

    await rateCard(dependencies, input({ answerDurationMs: MAX_ANSWER_DURATION_MS + 5000 }));

    expect(await dependencies.reviewLog.listByCard(CARD.id)).toMatchObject([
      { answerDurationMs: MAX_ANSWER_DURATION_MS },
    ]);
  });

  it('keeps the event when saving the card state fails, so a rebuild can repair it', async () => {
    const failingStates: CardStateRepository = {
      get: () => Promise.resolve(undefined),
      save: () => Promise.reject(new Error('quota exceeded')),
    };
    const dependencies = await setup({ cardStateRepository: failingStates });

    await expect(rateCard(dependencies, input())).rejects.toThrow('quota exceeded');

    expect(await dependencies.reviewLog.listByCard(CARD.id)).toHaveLength(1);
  });

  it.each([
    { helpStagesUsed: -1 },
    { helpStagesUsed: 0.5 },
    { answerDurationMs: -1 },
    { answer: 'perfect' },
    { cardId: 'not-a-uuid' },
  ])('throws on malformed input %j', async (overrides) => {
    const dependencies = await setup();
    await expect(
      rateCard(dependencies, { ...input(), ...overrides } as RateCardInput),
    ).rejects.toThrow();
  });
});
