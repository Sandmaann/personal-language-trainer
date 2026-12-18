import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import type { Category } from '../../domain/category';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { testUuid } from '../testing/entries';
import { setCategoryCardTypes } from './set-category-card-types';

const NOW = '2026-12-10T09:00:00.000Z';
const level: Category = {
  id: testUuid(1),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
  name: 'N2',
  group: 'Level',
  kind: 'system',
  parentId: null,
};

async function setup() {
  const categoryRepository = createInMemoryCategoryRepository();
  await categoryRepository.save(level);
  const dependencies = {
    categoryRepository,
    clock: createFixedClock(NOW),
    languageModule: createTestLanguageModule(),
  };
  return { categoryRepository, dependencies };
}

describe('setCategoryCardTypes', () => {
  it('sets a rule per entry type, in module order, and keeps rules of other types', async () => {
    const { categoryRepository, dependencies } = await setup();

    await setCategoryCardTypes(dependencies, {
      categoryId: level.id,
      entryType: 'symbol',
      cardTypes: ['symbol-read'],
    });
    expect(
      await setCategoryCardTypes(dependencies, {
        categoryId: level.id,
        entryType: 'word',
        cardTypes: ['word-backward', 'word-forward'],
      }),
    ).toEqual({ ok: true });

    expect(await categoryRepository.get(level.id)).toEqual({
      ...level,
      updatedAt: NOW,
      cardTypes: { symbol: ['symbol-read'], word: ['word-forward', 'word-backward'] },
    });
  });

  it('removes a rule and leaves no empty field', async () => {
    const { categoryRepository, dependencies } = await setup();
    await setCategoryCardTypes(dependencies, {
      categoryId: level.id,
      entryType: 'word',
      cardTypes: ['word-forward'],
    });

    await setCategoryCardTypes(dependencies, {
      categoryId: level.id,
      entryType: 'word',
      cardTypes: null,
    });

    const stored = await categoryRepository.get(level.id);
    expect(stored).toEqual({ ...level, updatedAt: NOW });
    expect(stored && 'cardTypes' in stored).toBe(false);
  });

  it('reports an unknown category', async () => {
    const { dependencies } = await setup();
    expect(
      await setCategoryCardTypes(dependencies, {
        categoryId: testUuid(99),
        entryType: 'word',
        cardTypes: ['word-forward'],
      }),
    ).toEqual({ ok: false, error: 'not-found' });
  });

  it.each([[['symbol-read']], [['word-removed']], [['word-forward', 'symbol-read']], [[]]])(
    'throws on the card types %j and changes nothing',
    async (cardTypes) => {
      const { categoryRepository, dependencies } = await setup();
      await expect(
        setCategoryCardTypes(dependencies, { categoryId: level.id, entryType: 'word', cardTypes }),
      ).rejects.toThrow();
      expect(await categoryRepository.get(level.id)).toEqual(level);
    },
  );
});
