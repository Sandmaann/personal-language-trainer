import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import {
  syncSystemCategories,
  type SyncSystemCategoriesDependencies,
} from './sync-system-categories';

const levelId = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const basicsId = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f02';

function setup() {
  const categoryRepository = createInMemoryCategoryRepository();
  const clock = createFixedClock('2026-12-09T10:00:00.000Z');
  const dependencies: SyncSystemCategoriesDependencies = {
    categoryRepository,
    clock,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
  };
  return { categoryRepository, clock, dependencies };
}

describe('syncSystemCategories', () => {
  it('creates all system categories of the module with their fixed ids and English names', async () => {
    const { categoryRepository, dependencies } = setup();

    expect(await syncSystemCategories(dependencies)).toEqual({ createdIds: [levelId, basicsId] });
    expect(await categoryRepository.get(levelId)).toEqual({
      id: levelId,
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-09T10:00:00.000Z',
      updatedAt: '2026-12-09T10:00:00.000Z',
      name: 'A1',
      group: 'Level',
      kind: 'system',
      parentId: null,
    });
    expect(await categoryRepository.get(basicsId)).toMatchObject({ name: 'Basics', group: null });
  });

  it('changes nothing on a second run', async () => {
    const { categoryRepository, clock, dependencies } = setup();
    await syncSystemCategories(dependencies);
    const before = await categoryRepository.list();
    clock.set('2026-12-10T08:00:00.000Z');

    expect(await syncSystemCategories(dependencies)).toEqual({ createdIds: [] });
    expect(await categoryRepository.list()).toEqual(before);
  });

  it('keeps an existing category unchanged and creates only the missing ones', async () => {
    const { categoryRepository, dependencies } = setup();
    const existing = {
      id: levelId,
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
      name: 'Beginner',
      group: 'Level',
      kind: 'system' as const,
      parentId: null,
    };
    await categoryRepository.save(existing);

    expect(await syncSystemCategories(dependencies)).toEqual({ createdIds: [basicsId] });
    expect(await categoryRepository.get(levelId)).toEqual(existing);
  });
});
