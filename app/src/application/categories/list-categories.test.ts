import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { testEntry, testUuid } from '../testing/entries';
import { listCategories } from './list-categories';

const base = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  parentId: null,
};

function view(n: number, name: string, group: string | null = null, kind = 'own') {
  return { id: testUuid(n), name, group, kind, hidden: false, entryCount: 0, cardTypes: {} };
}

describe('listCategories', () => {
  it('returns every category with name, group, kind, hidden flag, entry count and rule', async () => {
    const categoryRepository = createInMemoryCategoryRepository();
    const entryRepository = createInMemoryEntryRepository();
    await categoryRepository.save({
      ...base,
      id: testUuid(1),
      name: 'N5',
      group: 'Level',
      kind: 'system',
      hidden: true,
    });
    await categoryRepository.save({
      ...base,
      id: testUuid(2),
      name: 'Doctor',
      group: null,
      kind: 'own',
      cardTypes: { word: ['word-forward'] },
    });
    await categoryRepository.save({
      ...base,
      id: testUuid(3),
      name: 'Food',
      group: null,
      kind: 'own',
    });
    await entryRepository.save(testEntry(11, { categoryIds: [testUuid(1), testUuid(2)] }));
    await entryRepository.save(testEntry(12, { categoryIds: [testUuid(2)], suspended: true }));
    await entryRepository.save(
      testEntry(13, { categoryIds: [testUuid(2)], deletedAt: '2026-12-10T09:00:00.000Z' }),
    );

    const { categories } = await listCategories({ categoryRepository, entryRepository });

    expect(categories.toSorted((a, b) => a.id.localeCompare(b.id))).toEqual([
      { ...view(1, 'N5', 'Level', 'system'), hidden: true, entryCount: 1 },
      { ...view(2, 'Doctor'), entryCount: 2, cardTypes: { word: ['word-forward'] } },
      view(3, 'Food'),
    ]);
  });
});
