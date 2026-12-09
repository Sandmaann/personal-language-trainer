import { describe, expect, it } from 'vitest';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { testEntry, testUuid } from '../testing/entries';
import { getEntry } from './get-entry';

describe('getEntry', () => {
  it('returns the entry for display', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(testEntry(1, { categoryIds: [testUuid(100)] }));

    expect(await getEntry({ entryRepository }, { entryId: testUuid(1) })).toEqual({
      ok: true,
      entry: {
        id: testUuid(1),
        entryType: 'word',
        fields: { term: 'aqua', translation: 'Wasser' },
        categoryIds: [testUuid(100)],
      },
    });
  });

  it.each([testUuid(2), 'not-a-uuid', ''])('reports %j as not found', async (entryId) => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(testEntry(1));
    expect(await getEntry({ entryRepository }, { entryId })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });
});
