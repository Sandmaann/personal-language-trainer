import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import type { Category } from '../../domain/category';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { testUuid } from '../testing/entries';
import { setCategoryHidden } from './set-category-hidden';

const NOW = '2026-12-10T09:00:00.000Z';
const level: Category = {
  id: testUuid(1),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
  name: 'N5',
  group: 'Level',
  kind: 'system',
  parentId: null,
};
const own: Category = { ...level, id: testUuid(2), name: 'Doctor', group: null, kind: 'own' };

async function setup() {
  const categoryRepository = createInMemoryCategoryRepository();
  await categoryRepository.save(level);
  await categoryRepository.save(own);
  return { categoryRepository, dependencies: { categoryRepository, clock: createFixedClock(NOW) } };
}

describe('setCategoryHidden', () => {
  it('hides a system category and shows it again without leaving a flag', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await setCategoryHidden(dependencies, { categoryId: level.id, hidden: true })).toEqual({
      ok: true,
    });
    expect(await categoryRepository.get(level.id)).toEqual({
      ...level,
      hidden: true,
      updatedAt: NOW,
    });

    await setCategoryHidden(dependencies, { categoryId: level.id, hidden: false });
    expect(await categoryRepository.get(level.id)).toEqual({ ...level, updatedAt: NOW });
  });

  it('does not hide own categories and reports unknown ones', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await setCategoryHidden(dependencies, { categoryId: own.id, hidden: true })).toEqual({
      ok: false,
      error: 'own',
    });
    expect(
      await setCategoryHidden(dependencies, { categoryId: testUuid(9), hidden: true }),
    ).toEqual({ ok: false, error: 'not-found' });
    expect(await categoryRepository.get(own.id)).toEqual(own);
  });
});
