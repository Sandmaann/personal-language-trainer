import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { Card } from '../../domain/card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { REVIEW_EVENT_SCHEMA_VERSION } from '../../domain/review-event';
import { createScheduler } from '../../domain/scheduling';
import { setEntrySuspended } from '../entries/set-entry-suspended';
import { rateCard } from '../reviews/rate-card';
import { testEntry, testUuid } from '../testing/entries';
import type { SessionDependencies } from './dependencies';
import { getSessionQueue } from './get-session-queue';
import { getSessionSummary } from './get-session-summary';
import { getStudyCard } from './get-study-card';

const NOW = '2026-12-10T09:00:00.000Z';

function card(n: number, entryN: number, overrides: Partial<Card> = {}): Card {
  return {
    id: testUuid(n),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    entryId: testUuid(entryN),
    cardType: 'word-forward',
    exerciseVariant: '1',
    ...overrides,
  };
}

async function setup({
  entries = [1, 2, 3],
  cards = [card(11, 1), card(12, 1), card(21, 2), card(31, 3)],
} = {}) {
  const dependencies: SessionDependencies = {
    cardRepository: createInMemoryCardRepository(),
    cardStateRepository: createInMemoryCardStateRepository(),
    entryRepository: createInMemoryEntryRepository(),
    reviewLog: createInMemoryReviewLog(),
    settingsRepository: createInMemorySettingsRepository(),
    clock: createFixedClock(NOW, 60),
    userId: LOCAL_USER_ID,
  };
  for (const n of entries) await dependencies.entryRepository.save(testEntry(n));
  for (const item of cards) await dependencies.cardRepository.save(item);
  const reviews = {
    ...dependencies,
    idGenerator: createSequentialIdGenerator(),
    scheduler: createScheduler(),
  };
  const rate = (cardId: string, answer: 'again' | 'good' | 'dont-know') =>
    rateCard(reviews, { cardId, answer, helpStagesUsed: 0, answerDurationMs: 2000 });
  return { dependencies, rate, clock: dependencies.clock as ReturnType<typeof createFixedClock> };
}

async function appendRefresh(dependencies: SessionDependencies, cardId: string) {
  await dependencies.reviewLog.append({
    id: testUuid(800),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: NOW,
    updatedAt: NOW,
    type: 'refresh',
    cardId,
    occurredAt: NOW,
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    result: 'knew',
  });
}

describe('getSessionQueue', () => {
  it('starts a session now and shows one card per entry', async () => {
    const { dependencies } = await setup();
    expect(await getSessionQueue(dependencies)).toEqual({
      since: NOW,
      cardIds: [testUuid(11), testUuid(21), testUuid(31)],
    });
  });

  it('keeps the start of a running session', async () => {
    const { dependencies } = await setup();
    const since = '2026-12-10T08:30:00.000Z';
    expect((await getSessionQueue(dependencies, { since })).since).toBe(since);
  });

  it.each(['nonsense', '2026-13-45T99:00:00Z', ''])(
    'starts a new session for the invalid start %j',
    async (since) => {
      const { dependencies } = await setup();
      expect((await getSessionQueue(dependencies, { since })).since).toBe(NOW);
    },
  );

  it('moves a start from an earlier study day to the start of today', async () => {
    const { dependencies } = await setup();
    // 04:00 CET on 10 Dec = 03:00 UTC.
    expect((await getSessionQueue(dependencies, { since: '2026-12-08T09:00:00.000Z' })).since).toBe(
      '2026-12-10T03:00:00.000Z',
    );
  });

  it('respects the new-card setting', async () => {
    const { dependencies } = await setup();
    await dependencies.settingsRepository.save({
      id: testUuid(900),
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: NOW,
      updatedAt: NOW,
      uiLanguage: 'en',
      theme: 'system',
      newCardsPerDay: 1,
    });
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([testUuid(11)]);
  });

  it('leaves out cards of deleted and suspended entries', async () => {
    const { dependencies } = await setup();
    await dependencies.entryRepository.save(testEntry(2, { suspended: true }));
    await dependencies.entryRepository.save(
      testEntry(3, { deletedAt: '2026-12-10T08:00:00.000Z' }),
    );
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([testUuid(11)]);
  });

  it('studies a resumed entry again with its old progress', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'good');
    const stateBefore = await dependencies.cardStateRepository.get(testUuid(11));
    await setEntrySuspended({ ...dependencies }, { entryId: testUuid(1), suspended: true });
    clock.set('2027-06-01T09:00:00.000Z');
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([]);

    await setEntrySuspended({ ...dependencies }, { entryId: testUuid(1), suspended: false });

    expect((await getSessionQueue(dependencies)).cardIds).toEqual([testUuid(11)]);
    expect(await dependencies.cardStateRepository.get(testUuid(11))).toEqual(stateBefore);
  });

  it('leaves out cards whose entry is gone', async () => {
    const { dependencies } = await setup({ entries: [1, 3] });
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([testUuid(11), testUuid(31)]);
  });

  it('brings an "Again" card back and keeps its sibling out today', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'again');
    clock.set('2026-12-10T09:01:00.000Z');

    expect((await getSessionQueue(dependencies)).cardIds).toEqual([
      testUuid(21),
      testUuid(31),
      testUuid(11),
    ]);
  });

  it('does not show a card again today after Good on its second answer', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'good');
    clock.set('2026-12-10T09:15:00.000Z');
    await rate(testUuid(11), 'good');
    clock.set('2026-12-10T09:16:00.000Z');

    expect((await getSessionQueue(dependencies)).cardIds).toEqual([]);
  });

  it('counts new cards across sessions on the same study day, and resets at 04:00', async () => {
    const { dependencies, rate, clock } = await setup();
    await dependencies.settingsRepository.save({
      id: testUuid(900),
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: NOW,
      updatedAt: NOW,
      uiLanguage: 'en',
      theme: 'system',
      newCardsPerDay: 2,
    });
    await rate(testUuid(11), 'good');
    await rate(testUuid(21), 'good');
    clock.set('2026-12-10T20:00:00.000Z');
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([]);

    // 03:00 UTC = 04:00 CET: the next study day.
    clock.set('2026-12-11T03:00:00.000Z');
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([testUuid(12), testUuid(31)]);
  });

  it('ignores refresh events for the study day', async () => {
    const { dependencies } = await setup();
    await appendRefresh(dependencies, testUuid(12));
    expect((await getSessionQueue(dependencies)).cardIds).toEqual([
      testUuid(11),
      testUuid(21),
      testUuid(31),
    ]);
  });
});

describe('getStudyCard', () => {
  it('returns the card with the fields of its entry', async () => {
    const { dependencies } = await setup();
    expect(await getStudyCard(dependencies, { cardId: testUuid(12) })).toEqual({
      ok: true,
      card: {
        cardId: testUuid(12),
        cardType: 'word-forward',
        entryId: testUuid(1),
        entryType: 'word',
        fields: { term: 'aqua', translation: 'Wasser' },
      },
    });
  });

  it('reports a card of a suspended entry as not found', async () => {
    const { dependencies } = await setup();
    await dependencies.entryRepository.save(testEntry(1, { suspended: true }));
    expect(await getStudyCard(dependencies, { cardId: testUuid(11) })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });

  it('reports an unknown card or a card without entry as not found', async () => {
    const { dependencies } = await setup({ entries: [2] });
    expect(await getStudyCard(dependencies, { cardId: testUuid(99) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    expect(await getStudyCard(dependencies, { cardId: testUuid(11) })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });
});

describe('getSessionSummary', () => {
  it('summarises only the ratings since the session start', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'good');
    const since = '2026-12-10T10:00:00.000Z';
    clock.set('2026-12-10T10:00:00.000Z');
    await rate(testUuid(21), 'again');
    clock.set('2026-12-10T10:01:00.000Z');
    await rate(testUuid(31), 'dont-know');
    clock.set('2026-12-10T10:11:00.000Z');
    await rate(testUuid(21), 'good');

    expect(await getSessionSummary(dependencies, { since })).toEqual({
      ratings: 3,
      cards: 2,
      successRate: 0,
    });
  });

  it('does not count refresh events', async () => {
    const { dependencies, rate } = await setup();
    await rate(testUuid(11), 'good');
    await appendRefresh(dependencies, testUuid(21));
    expect((await getSessionSummary(dependencies, { since: NOW })).ratings).toBe(1);
  });

  it('keeps ratings of a session that ended early', async () => {
    const { dependencies, rate } = await setup();
    await rate(testUuid(11), 'good');
    expect(await getSessionSummary(dependencies, { since: NOW })).toEqual({
      ratings: 1,
      cards: 1,
      successRate: 1,
    });
  });
});
