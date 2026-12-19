import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { plainRubyText } from '../../domain/language-extensions';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createScheduler, type Scheduler } from '../../domain/scheduling';
import type { RatingAnswer } from '../../domain/scheduling';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { rateCard } from '../reviews/rate-card';
import { updateSettings } from '../settings/update-settings';
import { testUuid } from '../testing/entries';
import { createEntry } from './create-entry';
import { deleteEntry } from './delete-entry';
import { getEntryProgress, type EntryProgressDependencies } from './get-entry-progress';
import { updateEntry } from './update-entry';

const START = '2026-12-10T08:00:00.000Z';

async function setup() {
  const clock = createFixedClock(START);
  const shared = {
    entryRepository: createInMemoryEntryRepository(),
    cardRepository: createInMemoryCardRepository(),
    cardStateRepository: createInMemoryCardStateRepository(),
    reviewLog: createInMemoryReviewLog(),
    settingsRepository: createInMemorySettingsRepository(),
    idGenerator: createSequentialIdGenerator(),
    clock,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
    scheduler: createScheduler(),
  };
  const entries = {
    ...shared,
    categoryRepository: createInMemoryCategoryRepository(),
    parseRubyText: plainRubyText,
  };
  const created = await createEntry(entries, {
    entryType: 'word',
    fields: { term: 'aqua', translation: 'Wasser' },
    categoryIds: [],
  });
  if (!created.ok) throw new Error('setup failed');
  const [forwardId = '', backwardId = ''] = created.cardIds;
  const rate = (cardId: string, answer: RatingAnswer) =>
    rateCard(shared, { cardId, answer, helpStagesUsed: 0, answerDurationMs: 1 });
  const progress = (overrides: Partial<EntryProgressDependencies> = {}) =>
    getEntryProgress({ ...shared, ...overrides }, { entryId: created.entryId });
  return {
    shared,
    entries,
    clock,
    entryId: created.entryId,
    forwardId,
    backwardId,
    rate,
    progress,
  };
}

describe('getEntryProgress', () => {
  it('reports a new entry with its card types in module order', async () => {
    const { progress, forwardId, backwardId } = await setup();
    expect(await progress()).toEqual({
      ok: true,
      progress: {
        status: 'new',
        reviews: 0,
        successRate: null,
        nextDue: null,
        dueToday: false,
        cards: [
          expect.objectContaining({ cardId: forwardId, cardType: 'word-forward', status: 'new' }),
          expect.objectContaining({ cardId: backwardId, cardType: 'word-backward', status: 'new' }),
        ],
      },
    });
  });

  it('combines the log and states of its cards', async () => {
    const { progress, rate, shared, forwardId, backwardId } = await setup();
    await rate(forwardId, 'good');
    await rate(backwardId, 'again');
    const forwardState = await shared.cardStateRepository.get(forwardId);
    const backwardState = await shared.cardStateRepository.get(backwardId);

    const result = await progress();
    expect(result).toMatchObject({
      ok: true,
      progress: {
        status: 'learning',
        reviews: 2,
        successRate: 0.5,
        nextDue: backwardState?.due,
        dueToday: true,
        cards: [
          { cardType: 'word-forward', status: 'learned', nextDue: forwardState?.due },
          { cardType: 'word-backward', status: 'learning', successRate: 0 },
        ],
      },
    });
  });

  it('rebuilds a missing cached state from the log without storing it', async () => {
    const { progress, rate, forwardId } = await setup();
    await rate(forwardId, 'good');
    const withCache = await progress();
    const emptyCache = createInMemoryCardStateRepository();

    expect(await progress({ cardStateRepository: emptyCache })).toEqual(withCache);
    expect(await emptyCache.list()).toEqual([]);
  });

  it('rebuilds a cached state that no longer matches the log', async () => {
    const { progress, rate, shared, forwardId } = await setup();
    await rate(forwardId, 'again');
    const outdated = await shared.cardStateRepository.get(forwardId);
    await rate(forwardId, 'good');
    const current = await progress();
    if (outdated) await shared.cardStateRepository.save(outdated);

    expect(await progress()).toEqual(current);
  });

  it('falls back to the cached state when the scheduler is unavailable', async () => {
    const { progress, rate, forwardId } = await setup();
    await rate(forwardId, 'good');
    const unavailable: Promise<Scheduler> = Promise.reject(new Error('no model'));
    unavailable.catch(() => undefined);
    const emptyCache = createInMemoryCardStateRepository();

    const cached = await progress({ scheduler: unavailable });
    expect(cached).toMatchObject({
      ok: true,
      progress: { cards: [{ status: 'learned' }, { status: 'new' }] },
    });
    const missing = await progress({ scheduler: unavailable, cardStateRepository: emptyCache });
    expect(missing).toMatchObject({
      ok: true,
      progress: { cards: [{ status: 'new', reviews: 1 }, { status: 'new' }] },
    });
  });

  it('follows the setting for Hard', async () => {
    const { progress, rate, shared, forwardId } = await setup();
    await rate(forwardId, 'hard');
    expect(await progress()).toMatchObject({ progress: { successRate: 1 } });

    await updateSettings(shared, { hardCountsAsKnown: false });
    expect(await progress()).toMatchObject({ progress: { successRate: 0 } });
  });

  it('uses the local study day for "due today"', async () => {
    const { progress, rate, shared, clock, forwardId } = await setup();
    await rate(forwardId, 'good');
    const state = await shared.cardStateRepository.get(forwardId);
    if (state) await shared.cardStateRepository.save({ ...state, due: '2026-12-11T03:30:00.000Z' });
    clock.set('2026-12-11T02:30:00.000Z');
    // UTC: the study day ends at 04:00Z; at UTC+1 it ends at 03:00Z, before the due time.
    expect(await progress()).toMatchObject({ progress: { dueToday: true } });
    const plusOne = createFixedClock('2026-12-11T02:30:00.000Z', 60);
    expect(await progress({ clock: plusOne })).toMatchObject({ progress: { dueToday: false } });
  });

  it('lists a suspended direction with its progress but leaves it out of the totals', async () => {
    const { progress, rate, entries, entryId, forwardId, backwardId } = await setup();
    await rate(forwardId, 'good');
    await rate(backwardId, 'again');
    await updateEntry(entries, {
      entryId,
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [],
      cardTypes: ['word-forward'],
    });

    expect(await progress()).toMatchObject({
      ok: true,
      progress: {
        status: 'learned',
        reviews: 1,
        successRate: 1,
        cards: [
          { cardType: 'word-forward', suspended: false },
          { cardType: 'word-backward', suspended: true, status: 'learning', reviews: 1 },
        ],
      },
    });
  });

  it('does not find a deleted entry', async () => {
    const { progress, entries, entryId } = await setup();
    await deleteEntry(entries, { entryId });
    expect(await progress()).toEqual({ ok: false, error: 'not-found' });
  });

  it.each([testUuid(999), 'not-a-uuid', ''])('reports %j as not found', async (entryId) => {
    const { shared } = await setup();
    expect(await getEntryProgress(shared, { entryId })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });
});
