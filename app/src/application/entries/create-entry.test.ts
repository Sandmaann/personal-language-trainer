import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { Category } from '../../domain/category';
import { MAX_FIELD_LENGTH } from '../../domain/entry';
import { plainRubyText } from '../../domain/language-extensions';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { DEFAULT_SETTINGS_VALUES, type Settings } from '../../domain/settings';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { createEntry, type CreateEntryInput } from './create-entry';
import type { EntryDependencies } from './dependencies';

const categoryId = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const ENTRY_ID = '00000000-0000-4000-8000-000000000001';

function testSettings(): Settings {
  return {
    ...DEFAULT_SETTINGS_VALUES,
    id: '00000000-0000-4000-8000-000000000900',
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  };
}

function testCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: categoryId,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    name: 'N2',
    group: 'Level',
    kind: 'own',
    parentId: null,
    ...overrides,
  };
}

function setup() {
  const entryRepository = createInMemoryEntryRepository();
  const cardRepository = createInMemoryCardRepository();
  const categoryRepository = createInMemoryCategoryRepository();
  const settingsRepository = createInMemorySettingsRepository();
  const dependencies: EntryDependencies = {
    entryRepository,
    cardRepository,
    categoryRepository,
    settingsRepository,
    clock: createFixedClock('2026-12-09T10:00:00.000Z'),
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
    parseRubyText: plainRubyText,
  };
  return { entryRepository, cardRepository, categoryRepository, settingsRepository, dependencies };
}

describe('createEntry', () => {
  it('saves a manual entry and one card per configured card type', async () => {
    const { entryRepository, cardRepository, dependencies } = setup();

    const result = await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [categoryId],
    });

    const entryId = '00000000-0000-4000-8000-000000000001';
    expect(result).toEqual({
      ok: true,
      entryId,
      cardIds: ['00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003'],
    });
    expect(await entryRepository.get(entryId)).toEqual({
      id: entryId,
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [categoryId],
      media: { audio: [], image: [], video: [] },
      provenance: { kind: 'manual' },
    });
    const cards = await cardRepository.listByEntry(entryId);
    expect(cards.map((card) => card.cardType).sort()).toEqual(['word-backward', 'word-forward']);
  });

  it('creates one card for an entry type with one card type', async () => {
    const { cardRepository, dependencies } = setup();

    const result = await createEntry(dependencies, {
      entryType: 'symbol',
      fields: { glyph: 'a' },
      categoryIds: [],
    });

    expect(result.ok && result.cardIds).toHaveLength(1);
    expect(await cardRepository.listByEntry('00000000-0000-4000-8000-000000000001')).toHaveLength(
      1,
    );
  });

  it('creates only the card types the learner chose', async () => {
    const { cardRepository, dependencies } = setup();

    const result = await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [],
      cardTypes: ['word-backward'],
    });

    expect(result.ok && result.cardIds).toHaveLength(1);
    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map((card) => card.cardType)).toEqual(['word-backward']);
  });

  it('uses the setting per entry type when nothing is chosen', async () => {
    const { cardRepository, settingsRepository, dependencies } = setup();
    await settingsRepository.save({
      ...testSettings(),
      cardTypeDefaults: { word: ['word-forward'] },
    });

    await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [],
    });

    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map((card) => card.cardType)).toEqual(['word-forward']);
  });

  it('uses the rules of the chosen categories over the setting', async () => {
    const { cardRepository, settingsRepository, categoryRepository, dependencies } = setup();
    await settingsRepository.save({
      ...testSettings(),
      cardTypeDefaults: { word: ['word-forward'] },
    });
    await categoryRepository.save(testCategory({ cardTypes: { word: ['word-backward'] } }));

    await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [categoryId],
    });

    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map((card) => card.cardType)).toEqual(['word-backward']);
  });

  it("takes the learner's choice over category rules and the setting", async () => {
    const { cardRepository, settingsRepository, categoryRepository, dependencies } = setup();
    await settingsRepository.save({
      ...testSettings(),
      cardTypeDefaults: { word: ['word-forward'] },
    });
    await categoryRepository.save(testCategory({ cardTypes: { word: ['word-forward'] } }));

    await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [categoryId],
      cardTypes: ['word-backward'],
    });

    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map((card) => card.cardType)).toEqual(['word-backward']);
  });

  it('ignores the rule of a category the entry does not have', async () => {
    const { cardRepository, categoryRepository, dependencies } = setup();
    await categoryRepository.save(testCategory({ cardTypes: { word: ['word-backward'] } }));

    await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [],
    });

    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map((card) => card.cardType).sort()).toEqual(['word-backward', 'word-forward']);
  });

  it.each([[['symbol-read']], [['word-forward', 'word-removed']], [[]]])(
    'throws on the card types %j and saves nothing',
    async (cardTypes) => {
      const { entryRepository, dependencies } = setup();
      await expect(
        createEntry(dependencies, {
          entryType: 'word',
          fields: { term: 'aqua', translation: 'Wasser' },
          categoryIds: [],
          cardTypes,
        }),
      ).rejects.toThrow();
      expect(await entryRepository.list()).toEqual([]);
    },
  );

  it.each([
    [
      'an unknown entry type',
      { entryType: 'missing', fields: {}, categoryIds: [] },
      [{ reason: 'unknown-entry-type' }],
    ],
    [
      'a missing required field',
      { entryType: 'word', fields: { term: 'aqua' }, categoryIds: [] },
      [{ reason: 'missing-field', field: 'translation' }],
    ],
    [
      'an unknown field',
      { entryType: 'symbol', fields: { glyph: 'a', colour: 'red' }, categoryIds: [] },
      [{ reason: 'unknown-field', field: 'colour' }],
    ],
  ])('returns %s as an error and saves nothing', async (_, input, errors) => {
    const { entryRepository, cardRepository, dependencies } = setup();

    expect(await createEntry(dependencies, input)).toEqual({ ok: false, errors });
    expect(await entryRepository.list()).toEqual([]);
    expect(await cardRepository.listByEntry('00000000-0000-4000-8000-000000000001')).toEqual([]);
  });

  it.each([
    { entryType: 'word', fields: { term: 1 }, categoryIds: [] },
    { entryType: 'word', fields: {}, categoryIds: ['Level: N5'] },
    { entryType: 'word', fields: {}, categoryIds: [], provenance: { kind: 'ai' } },
  ])('throws on malformed input %j and saves nothing', async (input) => {
    const { entryRepository, dependencies } = setup();

    await expect(createEntry(dependencies, input as unknown as CreateEntryInput)).rejects.toThrow();
    expect(await entryRepository.list()).toEqual([]);
  });

  it('rejects a field longer than the limit', async () => {
    const { dependencies } = setup();
    await expect(
      createEntry(dependencies, {
        entryType: 'word',
        fields: { term: 'a'.repeat(MAX_FIELD_LENGTH + 1), translation: 'Wasser' },
        categoryIds: [],
      }),
    ).rejects.toThrow();
  });

  it('accepts a field at the limit', async () => {
    const { dependencies } = setup();
    const result = await createEntry(dependencies, {
      entryType: 'word',
      fields: { term: 'a'.repeat(MAX_FIELD_LENGTH), translation: 'Wasser' },
      categoryIds: [],
    });
    expect(result.ok).toBe(true);
  });
});
