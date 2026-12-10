import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { testUuid } from '../testing/entries';
import { listCategories } from './list-categories';

describe('listCategories', () => {
  it('returns every category with name, group and kind', async () => {
    const categoryRepository = createInMemoryCategoryRepository();
    const base = {
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-10T08:00:00.000Z',
      updatedAt: '2026-12-10T08:00:00.000Z',
      parentId: null,
    };
    await categoryRepository.save({
      ...base,
      id: testUuid(1),
      name: 'N5',
      group: 'Level',
      kind: 'system',
    });
    await categoryRepository.save({
      ...base,
      id: testUuid(2),
      name: 'Doctor',
      group: null,
      kind: 'own',
    });

    const { categories } = await listCategories({ categoryRepository });

    expect(categories.toSorted((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: testUuid(1), name: 'N5', group: 'Level', kind: 'system' },
      { id: testUuid(2), name: 'Doctor', group: null, kind: 'own' },
    ]);
  });
});
