import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import type { Category } from '../../domain/category';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { testEntry, testUuid } from '../testing/entries';
import { createCategory } from './create-category';
import { deleteCategory } from './delete-category';
import type { CategoryDependencies } from './dependencies';
import { mergeCategories } from './merge-categories';
import { renameCategory } from './rename-category';

const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const EARLIER = '2026-12-01T08:00:00.000Z';
const NOW = '2026-12-10T09:00:00.000Z';

function category(id: string, overrides: Partial<Category> = {}): Category {
  return {
    id,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: EARLIER,
    updatedAt: EARLIER,
    name: 'Doctor',
    group: 'Topic',
    kind: 'own',
    parentId: null,
    ...overrides,
  };
}

const doctor = category(testUuid(101));
const food = category(testUuid(102), { name: 'Food' });
const levelA1 = category(LEVEL_A1, { name: 'A1', group: 'Level', kind: 'system' });

async function setup(categories: Category[] = [levelA1, doctor, food]) {
  const categoryRepository = createInMemoryCategoryRepository();
  const entryRepository = createInMemoryEntryRepository();
  for (const saved of categories) await categoryRepository.save(saved);
  const dependencies: CategoryDependencies = {
    categoryRepository,
    entryRepository,
    clock: createFixedClock(NOW),
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
  };
  return { categoryRepository, entryRepository, dependencies };
}

describe('createCategory', () => {
  it('creates an own category from group and value', async () => {
    const { categoryRepository, dependencies } = await setup();

    const output = await createCategory(dependencies, { text: ' Course : Lesson 12 ' });

    if (!output.ok) throw new Error('expected a category');
    expect(output.created).toBe(true);
    expect(await categoryRepository.get(output.categoryId)).toEqual({
      id: output.categoryId,
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: NOW,
      updatedAt: NOW,
      name: 'Lesson 12',
      group: 'Course',
      kind: 'own',
      parentId: null,
    });
  });

  it('creates a value-only category', async () => {
    const { categoryRepository, dependencies } = await setup();

    const output = await createCategory(dependencies, { text: '料理' });

    if (!output.ok) throw new Error('expected a category');
    expect(await categoryRepository.get(output.categoryId)).toMatchObject({
      name: '料理',
      group: null,
    });
  });

  it('returns an existing category instead of a duplicate', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await createCategory(dependencies, { text: 'topic: DOCTOR' })).toEqual({
      ok: true,
      categoryId: doctor.id,
      created: false,
    });
    expect(await categoryRepository.list()).toHaveLength(3);
  });

  it('finds a system category by its translated name, also when hidden', async () => {
    const { dependencies } = await setup([{ ...levelA1, hidden: true }]);

    expect(await createCategory(dependencies, { text: 'Niveau: A1' })).toEqual({
      ok: true,
      categoryId: LEVEL_A1,
      created: false,
    });
  });

  it('reports empty and too long text', async () => {
    const { categoryRepository, dependencies } = await setup([]);

    expect(await createCategory(dependencies, { text: 'Topic: ' })).toEqual({
      ok: false,
      error: 'empty',
    });
    expect(await createCategory(dependencies, { text: 'a'.repeat(101) })).toEqual({
      ok: false,
      error: 'too-long',
    });
    expect(await categoryRepository.list()).toEqual([]);
  });

  it('rejects input that is not text', async () => {
    const { dependencies } = await setup();
    await expect(createCategory(dependencies, { text: 5 } as never)).rejects.toThrow();
  });
});

describe('renameCategory', () => {
  it('renames an own category', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await renameCategory(dependencies, { categoryId: doctor.id, text: 'Health' })).toEqual({
      ok: true,
    });
    expect(await categoryRepository.get(doctor.id)).toEqual({
      ...doctor,
      name: 'Health',
      group: null,
      updatedAt: NOW,
    });
  });

  it('allows changing only the case of its own name', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(
      await renameCategory(dependencies, { categoryId: doctor.id, text: 'topic: doctor' }),
    ).toEqual({ ok: true });
    expect(await categoryRepository.get(doctor.id)).toMatchObject({ name: 'doctor' });
  });

  it('refuses a name another category has, own or system', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(
      await renameCategory(dependencies, { categoryId: doctor.id, text: 'Topic: food' }),
    ).toEqual({ ok: false, error: 'name-taken', existingId: food.id });
    expect(
      await renameCategory(dependencies, { categoryId: doctor.id, text: 'Niveau: A1' }),
    ).toEqual({ ok: false, error: 'name-taken', existingId: LEVEL_A1 });
    expect(await categoryRepository.get(doctor.id)).toEqual(doctor);
  });

  it('keeps system categories and reports unknown ones and invalid text', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await renameCategory(dependencies, { categoryId: LEVEL_A1, text: 'B1' })).toEqual({
      ok: false,
      error: 'system',
    });
    expect(await renameCategory(dependencies, { categoryId: testUuid(999), text: 'X' })).toEqual({
      ok: false,
      error: 'not-found',
    });
    expect(await renameCategory(dependencies, { categoryId: doctor.id, text: ' ' })).toEqual({
      ok: false,
      error: 'empty',
    });
    expect(await categoryRepository.get(LEVEL_A1)).toEqual(levelA1);
  });
});

describe('mergeCategories', () => {
  it('moves the entries to the target without duplicates and removes the source', async () => {
    const { categoryRepository, entryRepository, dependencies } = await setup();
    await entryRepository.save(testEntry(1, { categoryIds: [doctor.id] }));
    await entryRepository.save(testEntry(2, { categoryIds: [food.id, doctor.id, LEVEL_A1] }));
    await entryRepository.save(testEntry(3, { categoryIds: [LEVEL_A1] }));
    await entryRepository.save(testEntry(4, { categoryIds: [doctor.id], deletedAt: EARLIER }));

    expect(await mergeCategories(dependencies, { fromId: doctor.id, intoId: food.id })).toEqual({
      ok: true,
      changedEntries: 3,
    });

    expect(await categoryRepository.get(doctor.id)).toBeUndefined();
    expect(await entryRepository.get(testUuid(1))).toMatchObject({
      categoryIds: [food.id],
      updatedAt: NOW,
    });
    expect((await entryRepository.get(testUuid(2)))?.categoryIds).toEqual([LEVEL_A1, food.id]);
    expect(await entryRepository.get(testUuid(3))).toEqual(
      testEntry(3, { categoryIds: [LEVEL_A1] }),
    );
    expect((await entryRepository.get(testUuid(4)))?.categoryIds).toEqual([food.id]);
  });

  it('merges into a system category', async () => {
    const { entryRepository, dependencies } = await setup();
    await entryRepository.save(testEntry(1, { categoryIds: [doctor.id] }));

    expect(await mergeCategories(dependencies, { fromId: doctor.id, intoId: LEVEL_A1 })).toEqual({
      ok: true,
      changedEntries: 1,
    });
    expect((await entryRepository.get(testUuid(1)))?.categoryIds).toEqual([LEVEL_A1]);
  });

  it('never merges a system category away', async () => {
    const { categoryRepository, entryRepository, dependencies } = await setup();
    await entryRepository.save(testEntry(1, { categoryIds: [LEVEL_A1] }));

    expect(await mergeCategories(dependencies, { fromId: LEVEL_A1, intoId: doctor.id })).toEqual({
      ok: false,
      error: 'system',
    });
    expect(await categoryRepository.get(LEVEL_A1)).toEqual(levelA1);
    expect((await entryRepository.get(testUuid(1)))?.categoryIds).toEqual([LEVEL_A1]);
  });

  it('reports unknown and identical categories', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(
      await mergeCategories(dependencies, { fromId: doctor.id, intoId: testUuid(999) }),
    ).toEqual({ ok: false, error: 'not-found' });
    expect(
      await mergeCategories(dependencies, { fromId: testUuid(999), intoId: doctor.id }),
    ).toEqual({ ok: false, error: 'not-found' });
    expect(await mergeCategories(dependencies, { fromId: doctor.id, intoId: doctor.id })).toEqual({
      ok: false,
      error: 'same',
    });
    expect(await categoryRepository.get(doctor.id)).toEqual(doctor);
  });
});

describe('deleteCategory', () => {
  it('removes the category from all entries and keeps the entries', async () => {
    const { categoryRepository, entryRepository, dependencies } = await setup();
    await entryRepository.save(testEntry(1, { categoryIds: [doctor.id, food.id] }));
    await entryRepository.save(testEntry(2, { categoryIds: [doctor.id], suspended: true }));
    await entryRepository.save(testEntry(3, { categoryIds: [food.id] }));

    expect(await deleteCategory(dependencies, { categoryId: doctor.id })).toEqual({
      ok: true,
      changedEntries: 2,
    });

    expect(await categoryRepository.get(doctor.id)).toBeUndefined();
    expect(await entryRepository.get(testUuid(1))).toMatchObject({
      categoryIds: [food.id],
      updatedAt: NOW,
    });
    expect(await entryRepository.get(testUuid(2))).toMatchObject({
      categoryIds: [],
      suspended: true,
    });
    expect(await entryRepository.get(testUuid(3))).toEqual(
      testEntry(3, { categoryIds: [food.id] }),
    );
  });

  it('keeps system categories and reports unknown ones', async () => {
    const { categoryRepository, dependencies } = await setup();

    expect(await deleteCategory(dependencies, { categoryId: LEVEL_A1 })).toEqual({
      ok: false,
      error: 'system',
    });
    expect(await deleteCategory(dependencies, { categoryId: testUuid(999) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    expect(await categoryRepository.get(LEVEL_A1)).toEqual(levelA1);
  });
});
