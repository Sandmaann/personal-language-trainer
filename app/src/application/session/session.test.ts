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
import { undoLastRating } from '../reviews/undo-last-rating';
import { testEntry, testUuid } from '../testing/entries';
import type { SessionDependencies } from './dependencies';
import { getSessionQueue } from './get-session-queue';
import { getSessionSummary } from './get-session-summary';
import { getTodayOverview } from './get-today-overview';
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
  const rate = (cardId: string, answer: 'again' | 'hard' | 'good' | 'dont-know') =>
    rateCard(reviews, { cardId, answer, helpStagesUsed: 0, answerDurationMs: 2000 });
  return {
    dependencies,
    reviews,
    rate,
    clock: dependencies.clock as ReturnType<typeof createFixedClock>,
  };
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

/** A rating whose card record is missing, e.g. after a partial backup import. */
async function appendRating(dependencies: SessionDependencies, cardId: string) {
  await dependencies.reviewLog.append({
    id: testUuid(801),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: NOW,
    updatedAt: NOW,
    type: 'rating',
    cardId,
    occurredAt: NOW,
    eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
    rating: 'good',
    dontKnow: false,
    helpStagesUsed: 0,
    answerDurationMs: 2000,
  });
}

async function queuedIds(dependencies: SessionDependencies): Promise<string[]> {
  return (await getSessionQueue(dependencies)).cards.map((queued) => queued.cardId);
}

describe('getSessionQueue', () => {
  it('starts a session now and shows one card per entry', async () => {
    const { dependencies } = await setup();
    expect(await getSessionQueue(dependencies)).toEqual({
      since: NOW,
      cards: [
        { cardId: testUuid(11), stack: 'new' },
        { cardId: testUuid(21), stack: 'new' },
        { cardId: testUuid(31), stack: 'new' },
      ],
      counts: { new: 3, learning: 0, review: 0 },
      canUndo: false,
    });
  });

  it('offers undo only for ratings of the running session', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'good');
    clock.set('2026-12-10T10:00:00.000Z');
    const later = '2026-12-10T09:30:00.000Z';

    expect((await getSessionQueue(dependencies, { since: NOW })).canUndo).toBe(true);
    expect((await getSessionQueue(dependencies, { since: later })).canUndo).toBe(false);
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
    expect(await queuedIds(dependencies)).toEqual([testUuid(11)]);
  });

  it('leaves out cards of deleted and suspended entries', async () => {
    const { dependencies } = await setup();
    await dependencies.entryRepository.save(testEntry(2, { suspended: true }));
    await dependencies.entryRepository.save(
      testEntry(3, { deletedAt: '2026-12-10T08:00:00.000Z' }),
    );
    expect(await queuedIds(dependencies)).toEqual([testUuid(11)]);
  });

  it('leaves out suspended cards and studies the other direction instead', async () => {
    const { dependencies } = await setup({
      cards: [card(11, 1, { suspended: true }), card(12, 1), card(21, 2), card(31, 3)],
    });
    expect(await queuedIds(dependencies)).toEqual([testUuid(12), testUuid(21), testUuid(31)]);
  });

  it('studies a resumed entry again with its old progress', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'good');
    const stateBefore = await dependencies.cardStateRepository.get(testUuid(11));
    await setEntrySuspended({ ...dependencies }, { entryId: testUuid(1), suspended: true });
    clock.set('2027-06-01T09:00:00.000Z');
    expect(await queuedIds(dependencies)).toEqual([]);

    await setEntrySuspended({ ...dependencies }, { entryId: testUuid(1), suspended: false });

    expect(await queuedIds(dependencies)).toEqual([testUuid(11)]);
    expect(await dependencies.cardStateRepository.get(testUuid(11))).toEqual(stateBefore);
  });

  it('leaves out cards whose entry is gone', async () => {
    const { dependencies } = await setup({ entries: [1, 3] });
    expect(await queuedIds(dependencies)).toEqual([testUuid(11), testUuid(31)]);
  });

  it('brings an "Again" card back and keeps its sibling out today', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'again');
    clock.set('2026-12-10T09:00:30.000Z');

    const queue = await getSessionQueue(dependencies);
    expect(queue.cards.map((queued) => queued.cardId)).toEqual([
      testUuid(21),
      testUuid(31),
      testUuid(11),
    ]);
    expect(queue.counts).toEqual({ new: 2, learning: 1, review: 0 });

    // Once it is due, the "Again" card comes first.
    clock.set('2026-12-10T09:01:00.000Z');
    expect((await queuedIds(dependencies))[0]).toBe(testUuid(11));
  });

  it('says how long to wait for the next learning card if nothing else is left', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'hard');
    const now = '2026-12-10T09:00:10.000Z';
    clock.set(now);

    const queue = await getSessionQueue(dependencies);
    const due = (await dependencies.cardStateRepository.get(testUuid(11)))?.due ?? '';
    expect(queue.cards).toEqual([]);
    expect(queue.counts.learning).toBe(1);
    expect(queue.waitMs).toBe(Date.parse(due) - 20 * 60 * 1000 - Date.parse(now));
  });

  it('gives no wait while cards are queued', async () => {
    const { dependencies, rate, clock } = await setup({
      entries: [1, 2],
      cards: [card(11, 1), card(21, 2)],
    });
    await rate(testUuid(11), 'hard');
    clock.set('2026-12-10T09:00:10.000Z');

    const queue = await getSessionQueue(dependencies);
    expect(queue.cards.map((queued) => queued.cardId)).toEqual([testUuid(21)]);
    expect(queue.waitMs).toBeUndefined();
    expect(queue.counts).toEqual({ new: 1, learning: 1, review: 0 });
  });

  it('does not show a card again today after Good on its second answer', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'good');
    clock.set('2026-12-10T09:15:00.000Z');
    await rate(testUuid(11), 'good');
    clock.set('2026-12-10T09:16:00.000Z');

    expect(await queuedIds(dependencies)).toEqual([]);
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
    expect(await queuedIds(dependencies)).toEqual([]);

    // 03:00 UTC = 04:00 CET: the next study day.
    clock.set('2026-12-11T03:00:00.000Z');
    expect(await queuedIds(dependencies)).toEqual([testUuid(12), testUuid(31)]);
  });

  it('ignores refresh events for the study day', async () => {
    const { dependencies } = await setup();
    await appendRefresh(dependencies, testUuid(12));
    expect(await queuedIds(dependencies)).toEqual([testUuid(11), testUuid(21), testUuid(31)]);
  });
});

describe('getTodayOverview', () => {
  it('counts new cards as the session shows them, one per entry', async () => {
    const { dependencies } = await setup();
    expect(await getTodayOverview(dependencies)).toEqual({ due: 0, new: 3, done: 0 });
  });

  it('matches the session counters after ratings', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'again');
    await rate(testUuid(21), 'good');
    clock.set('2026-12-10T09:00:30.000Z');

    const { counts } = await getSessionQueue(dependencies);
    const overview = await getTodayOverview(dependencies);
    expect(overview).toEqual({ due: 1, new: 1, done: 2 });
    expect(overview.due).toBe(counts.learning + counts.review);
    expect(overview.new).toBe(counts.new);
  });

  it('counts reviews due today and leaves out the rest', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(11), 'good');
    await rate(testUuid(21), 'good');
    // Good on a new card moves it to review in 4 days.
    clock.set('2026-12-20T09:00:00.000Z');
    expect(await getTodayOverview(dependencies)).toEqual({ due: 2, new: 1, done: 0 });
  });

  it('counts a card rated several times today once', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'again');
    clock.set('2026-12-10T09:02:00.000Z');
    await rate(testUuid(11), 'again');
    expect((await getTodayOverview(dependencies)).done).toBe(1);
  });

  it('counts entries, not cards, as done', async () => {
    const { dependencies, rate } = await setup();
    // The queue never shows siblings on the same day; rating them directly still happens.
    await rate(testUuid(11), 'good');
    await rate(testUuid(12), 'good');
    await rate(testUuid(21), 'good');
    expect((await getTodayOverview(dependencies)).done).toBe(2);
  });

  it('counts a rated card without a stored card record as its own entry', async () => {
    const { dependencies, rate } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'good');
    await appendRating(dependencies, testUuid(99));
    expect((await getTodayOverview(dependencies)).done).toBe(2);
  });

  it('starts counting done cards again at 04:00', async () => {
    const { dependencies, rate, clock } = await setup();
    await rate(testUuid(21), 'good');
    // 03:00 UTC = 04:00 CET: the next study day.
    clock.set('2026-12-11T02:59:00.000Z');
    expect((await getTodayOverview(dependencies)).done).toBe(1);
    clock.set('2026-12-11T03:00:00.000Z');
    expect((await getTodayOverview(dependencies)).done).toBe(0);
  });

  it('keeps done cards of an entry deleted since, but no longer counts them as due', async () => {
    const { dependencies, rate } = await setup();
    await rate(testUuid(11), 'again');
    await dependencies.entryRepository.save(testEntry(1, { deletedAt: NOW }));
    expect(await getTodayOverview(dependencies)).toEqual({ due: 0, new: 2, done: 1 });
  });

  it('leaves out suspended entries', async () => {
    const { dependencies } = await setup();
    await dependencies.entryRepository.save(testEntry(2, { suspended: true }));
    expect((await getTodayOverview(dependencies)).new).toBe(2);
  });

  it('leaves out suspended cards', async () => {
    const { dependencies } = await setup({
      cards: [card(11, 1), card(21, 2, { suspended: true }), card(31, 3)],
    });
    expect((await getTodayOverview(dependencies)).new).toBe(2);
  });

  it('drops an undone rating from the done count', async () => {
    const { dependencies, reviews, rate } = await setup();
    await rate(testUuid(21), 'good');
    await undoLastRating(reviews, { since: NOW });
    expect(await getTodayOverview(dependencies)).toEqual({ due: 0, new: 3, done: 0 });
  });

  it('ignores refresh events', async () => {
    const { dependencies } = await setup();
    await appendRefresh(dependencies, testUuid(21));
    expect((await getTodayOverview(dependencies)).done).toBe(0);
  });

  it('says when the next learning card comes if nothing can be shown now', async () => {
    const { dependencies, rate, clock } = await setup({ entries: [1], cards: [card(11, 1)] });
    await rate(testUuid(11), 'hard');
    const now = '2026-12-10T09:00:10.000Z';
    clock.set(now);

    const due = (await dependencies.cardStateRepository.get(testUuid(11)))?.due ?? '';
    expect(await getTodayOverview(dependencies)).toEqual({
      due: 1,
      new: 0,
      done: 1,
      waitMs: Date.parse(due) - 20 * 60 * 1000 - Date.parse(now),
    });
  });

  it('shows zeros and no wait when there is nothing at all', async () => {
    const { dependencies } = await setup({ entries: [], cards: [] });
    expect(await getTodayOverview(dependencies)).toEqual({ due: 0, new: 0, done: 0 });
  });

  it('gives no wait while cards can be shown', async () => {
    const { dependencies, rate, clock } = await setup({
      entries: [1, 2],
      cards: [card(11, 1), card(21, 2)],
    });
    await rate(testUuid(11), 'hard');
    clock.set('2026-12-10T09:00:10.000Z');
    expect((await getTodayOverview(dependencies)).waitMs).toBeUndefined();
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

  it('reports a suspended card as not found', async () => {
    const { dependencies } = await setup({ cards: [card(11, 1, { suspended: true })] });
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

    expect(await getSessionSummary(dependencies, { since })).toMatchObject({
      ratings: 3,
      cards: 2,
      successRate: 0,
      firstAnswers: { again: 1, hard: 0, good: 0, easy: 0, dontKnow: 1 },
      durationMs: 11 * 60 * 1000,
      newCards: 2,
      reviewCards: 0,
      repeats: 1,
    });
  });

  it('counts Hard as known unless the learner switched it off', async () => {
    const { dependencies, rate } = await setup();
    await rate(testUuid(11), 'hard');
    expect((await getSessionSummary(dependencies, { since: NOW })).successRate).toBe(1);

    await dependencies.settingsRepository.save({
      id: testUuid(900),
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: NOW,
      updatedAt: NOW,
      uiLanguage: 'en',
      theme: 'system',
      hardCountsAsKnown: false,
    });
    expect((await getSessionSummary(dependencies, { since: NOW })).successRate).toBe(0);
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
    expect(await getSessionSummary(dependencies, { since: NOW })).toMatchObject({
      ratings: 1,
      cards: 1,
      successRate: 1,
    });
  });
});
