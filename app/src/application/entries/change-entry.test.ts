import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCardStateRepository } from '../../adapters/in-memory/card-state-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { plainRubyText } from '../../domain/language-extensions';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createScheduler } from '../../domain/scheduling';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { rateCard } from '../reviews/rate-card';
import { testUuid } from '../testing/entries';
import { createEntry } from './create-entry';
import { deleteEntry } from './delete-entry';
import type { EntryDependencies } from './dependencies';
import { setEntrySuspended } from './set-entry-suspended';
import { updateEntry } from './update-entry';

async function setup() {
  const clock = createFixedClock('2026-12-10T08:00:00.000Z');
  const dependencies: EntryDependencies = {
    entryRepository: createInMemoryEntryRepository(),
    cardRepository: createInMemoryCardRepository(),
    categoryRepository: createInMemoryCategoryRepository(),
    settingsRepository: createInMemorySettingsRepository(),
    clock,
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
    parseRubyText: plainRubyText,
  };
  const created = await createEntry(dependencies, {
    entryType: 'word',
    fields: { term: 'aqua', translation: 'Wasser' },
    categoryIds: [],
  });
  if (!created.ok) throw new Error('setup failed');
  return { dependencies, clock, entryId: created.entryId, cardIds: created.cardIds };
}

function reviewDependencies(
  dependencies: EntryDependencies,
  clock: ReturnType<typeof createFixedClock>,
) {
  return {
    cardRepository: dependencies.cardRepository,
    cardStateRepository: createInMemoryCardStateRepository(),
    reviewLog: createInMemoryReviewLog(),
    clock,
    idGenerator: dependencies.idGenerator,
    scheduler: createScheduler(),
  };
}

describe('updateEntry', () => {
  it('changes fields and categories and keeps cards, card state and the log', async () => {
    const { dependencies, clock, entryId, cardIds } = await setup();
    const reviews = {
      cardRepository: dependencies.cardRepository,
      cardStateRepository: createInMemoryCardStateRepository(),
      reviewLog: createInMemoryReviewLog(),
      clock,
      idGenerator: dependencies.idGenerator,
      scheduler: createScheduler(),
    };
    const [cardId = ''] = cardIds;
    await rateCard(reviews, { cardId, answer: 'good', helpStagesUsed: 0, answerDurationMs: 1 });
    const stateBefore = await reviews.cardStateRepository.get(cardId);
    clock.set('2026-12-10T09:00:00.000Z');

    const result = await updateEntry(dependencies, {
      entryId,
      fields: { term: 'aquae', translation: 'Wasser', note: 'Genitiv' },
      categoryIds: [testUuid(100)],
    });

    expect(result).toEqual({ ok: true });
    expect(await dependencies.entryRepository.get(entryId)).toMatchObject({
      fields: { term: 'aquae', translation: 'Wasser', note: 'Genitiv' },
      categoryIds: [testUuid(100)],
      createdAt: '2026-12-10T08:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
    });
    expect((await dependencies.cardRepository.listByEntry(entryId)).map((c) => c.id)).toEqual(
      cardIds,
    );
    expect(await reviews.cardStateRepository.get(cardId)).toEqual(stateBefore);
    expect(await reviews.reviewLog.listByCard(cardId)).toHaveLength(1);
  });

  it('returns field errors and changes nothing', async () => {
    const { dependencies, entryId } = await setup();
    const result = await updateEntry(dependencies, {
      entryId,
      fields: { term: 'aqua' },
      categoryIds: [],
    });
    expect(result).toEqual({
      ok: false,
      error: 'invalid-fields',
      errors: [{ field: 'translation', reason: 'missing-field' }],
    });
    expect((await dependencies.entryRepository.get(entryId))?.fields.translation).toBe('Wasser');
  });

  it('reports an unknown or deleted entry as not found', async () => {
    const { dependencies, entryId } = await setup();
    const input = { fields: { term: 'x', translation: 'y' }, categoryIds: [] };
    expect(await updateEntry(dependencies, { ...input, entryId: testUuid(99) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    await deleteEntry(dependencies, { entryId });
    expect(await updateEntry(dependencies, { ...input, entryId })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });

  it('rejects a field longer than the limit', async () => {
    const { dependencies, entryId } = await setup();
    await expect(
      updateEntry(dependencies, {
        entryId,
        fields: { term: 'a'.repeat(2001), translation: 'y' },
        categoryIds: [],
      }),
    ).rejects.toThrow();
  });
});

describe('updateEntry card types', () => {
  const fields = { term: 'aqua', translation: 'Wasser' };

  async function cardsOf(dependencies: EntryDependencies, entryId: string) {
    const cards = await dependencies.cardRepository.listByEntry(entryId);
    return cards.map(({ cardType, suspended }) => ({ cardType, suspended: suspended === true }));
  }

  it('leaves the cards alone when no card types are given', async () => {
    const { dependencies, entryId } = await setup();
    await updateEntry(dependencies, { entryId, fields, categoryIds: [] });
    expect(await cardsOf(dependencies, entryId)).toEqual([
      { cardType: 'word-forward', suspended: false },
      { cardType: 'word-backward', suspended: false },
    ]);
  });

  it('suspends a removed direction and keeps its state and log', async () => {
    const { dependencies, clock, entryId, cardIds } = await setup();
    const reviews = reviewDependencies(dependencies, clock);
    const backwardId = cardIds[1] ?? '';
    await rateCard(reviews, {
      cardId: backwardId,
      answer: 'good',
      helpStagesUsed: 0,
      answerDurationMs: 1,
    });
    const stateBefore = await reviews.cardStateRepository.get(backwardId);

    await updateEntry(dependencies, {
      entryId,
      fields,
      categoryIds: [],
      cardTypes: ['word-forward'],
    });

    expect(await cardsOf(dependencies, entryId)).toEqual([
      { cardType: 'word-forward', suspended: false },
      { cardType: 'word-backward', suspended: true },
    ]);
    expect(await reviews.cardStateRepository.get(backwardId)).toEqual(stateBefore);
    expect(await reviews.reviewLog.listByCard(backwardId)).toHaveLength(1);
  });

  it('resumes a removed direction with its progress when it is chosen again', async () => {
    const { dependencies, clock, entryId, cardIds } = await setup();
    const reviews = reviewDependencies(dependencies, clock);
    const backwardId = cardIds[1] ?? '';
    await rateCard(reviews, {
      cardId: backwardId,
      answer: 'good',
      helpStagesUsed: 0,
      answerDurationMs: 1,
    });
    const stateBefore = await reviews.cardStateRepository.get(backwardId);
    await updateEntry(dependencies, {
      entryId,
      fields,
      categoryIds: [],
      cardTypes: ['word-forward'],
    });

    await updateEntry(dependencies, {
      entryId,
      fields,
      categoryIds: [],
      cardTypes: ['word-forward', 'word-backward'],
    });

    const cards = await dependencies.cardRepository.listByEntry(entryId);
    expect(cards.map((card) => card.id)).toEqual(cardIds);
    expect(await cardsOf(dependencies, entryId)).toEqual([
      { cardType: 'word-forward', suspended: false },
      { cardType: 'word-backward', suspended: false },
    ]);
    expect(await reviews.cardStateRepository.get(backwardId)).toEqual(stateBefore);
  });

  it('adds a missing direction as a new card and keeps the progress of the others', async () => {
    const { dependencies, clock } = await setup();
    const created = await createEntry(dependencies, {
      entryType: 'word',
      fields,
      categoryIds: [],
      cardTypes: ['word-forward'],
    });
    if (!created.ok) throw new Error('setup failed');
    const [forwardId = ''] = created.cardIds;
    const reviews = reviewDependencies(dependencies, clock);
    await rateCard(reviews, {
      cardId: forwardId,
      answer: 'good',
      helpStagesUsed: 0,
      answerDurationMs: 1,
    });
    const stateBefore = await reviews.cardStateRepository.get(forwardId);
    clock.set('2026-12-10T09:00:00.000Z');

    await updateEntry(dependencies, {
      entryId: created.entryId,
      fields,
      categoryIds: [],
      cardTypes: ['word-forward', 'word-backward'],
    });

    const cards = await dependencies.cardRepository.listByEntry(created.entryId);
    const added = cards.find((card) => card.cardType === 'word-backward');
    expect(added).toMatchObject({
      entryId: created.entryId,
      createdAt: '2026-12-10T09:00:00.000Z',
      exerciseVariant: '1',
    });
    expect(await reviews.cardStateRepository.get(added?.id ?? '')).toBeUndefined();
    expect(await reviews.cardStateRepository.get(forwardId)).toEqual(stateBefore);
  });

  it.each([[['symbol-read']], [['word-removed']], [['word-forward', 'symbol-read']], [[]]])(
    'throws on the card types %j and changes nothing',
    async (cardTypes) => {
      const { dependencies, entryId } = await setup();
      await expect(
        updateEntry(dependencies, {
          entryId,
          fields: { term: 'changed', translation: 'Wasser' },
          categoryIds: [],
          cardTypes,
        }),
      ).rejects.toThrow();
      expect((await dependencies.entryRepository.get(entryId))?.fields.term).toBe('aqua');
      expect(await cardsOf(dependencies, entryId)).toHaveLength(2);
    },
  );
});

describe('deleteEntry', () => {
  it('marks the entry as deleted and keeps it and its cards', async () => {
    const { dependencies, clock, entryId, cardIds } = await setup();
    clock.set('2026-12-10T09:00:00.000Z');

    expect(await deleteEntry(dependencies, { entryId })).toEqual({ ok: true });

    expect(await dependencies.entryRepository.get(entryId)).toMatchObject({
      deletedAt: '2026-12-10T09:00:00.000Z',
      updatedAt: '2026-12-10T09:00:00.000Z',
    });
    expect(await dependencies.cardRepository.listByEntry(entryId)).toHaveLength(cardIds.length);
  });

  it('keeps the review log and card state of the deleted entry', async () => {
    const { dependencies, clock, entryId, cardIds } = await setup();
    const reviews = reviewDependencies(dependencies, clock);
    const [cardId = ''] = cardIds;
    await rateCard(reviews, { cardId, answer: 'good', helpStagesUsed: 0, answerDurationMs: 1 });
    const stateBefore = await reviews.cardStateRepository.get(cardId);

    await deleteEntry(dependencies, { entryId });

    expect(await reviews.reviewLog.listByCard(cardId)).toHaveLength(1);
    expect(await reviews.cardStateRepository.get(cardId)).toEqual(stateBefore);
  });

  it('reports an unknown or already deleted entry as not found', async () => {
    const { dependencies, entryId } = await setup();
    expect(await deleteEntry(dependencies, { entryId: testUuid(99) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    await deleteEntry(dependencies, { entryId });
    expect(await deleteEntry(dependencies, { entryId })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });
});

describe('setEntrySuspended', () => {
  it('suspends and resumes an entry', async () => {
    const { dependencies, clock, entryId } = await setup();
    clock.set('2026-12-10T09:00:00.000Z');

    expect(await setEntrySuspended(dependencies, { entryId, suspended: true })).toEqual({
      ok: true,
    });
    expect(await dependencies.entryRepository.get(entryId)).toMatchObject({
      suspended: true,
      updatedAt: '2026-12-10T09:00:00.000Z',
    });

    await setEntrySuspended(dependencies, { entryId, suspended: false });
    expect((await dependencies.entryRepository.get(entryId))?.suspended).toBe(false);
  });

  it('reports an unknown or deleted entry as not found', async () => {
    const { dependencies, entryId } = await setup();
    expect(
      await setEntrySuspended(dependencies, { entryId: testUuid(99), suspended: true }),
    ).toEqual({ ok: false, error: 'not-found' });
    await deleteEntry(dependencies, { entryId });
    expect(await setEntrySuspended(dependencies, { entryId, suspended: true })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });
});
