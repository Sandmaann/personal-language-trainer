import { describe, expect, it } from 'vitest';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { testEntry, testUuid } from '../testing/entries';
import { getRecentCategoryIds } from './get-recent-category-ids';

describe('getRecentCategoryIds', () => {
  it('returns no categories without entries', async () => {
    const entryRepository = createInMemoryEntryRepository();
    expect(await getRecentCategoryIds({ entryRepository })).toEqual({ categoryIds: [] });
  });

  it('returns the categories of the most recently created entry', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(
      testEntry(1, { createdAt: '2026-12-10T08:00:00.000Z', categoryIds: [testUuid(101)] }),
    );
    await entryRepository.save(
      testEntry(2, {
        createdAt: '2026-12-11T08:00:00.000Z',
        categoryIds: [testUuid(102), testUuid(103)],
      }),
    );
    await entryRepository.save(
      testEntry(3, { createdAt: '2026-12-09T08:00:00.000Z', categoryIds: [testUuid(104)] }),
    );

    expect(await getRecentCategoryIds({ entryRepository })).toEqual({
      categoryIds: [testUuid(102), testUuid(103)],
    });
  });

  it('ignores deleted entries', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(
      testEntry(1, { createdAt: '2026-12-10T08:00:00.000Z', categoryIds: [testUuid(101)] }),
    );
    await entryRepository.save(
      testEntry(2, {
        createdAt: '2026-12-11T08:00:00.000Z',
        categoryIds: [testUuid(102)],
        deletedAt: '2026-12-11T09:00:00.000Z',
      }),
    );
    expect(await getRecentCategoryIds({ entryRepository })).toEqual({
      categoryIds: [testUuid(101)],
    });
  });
});
