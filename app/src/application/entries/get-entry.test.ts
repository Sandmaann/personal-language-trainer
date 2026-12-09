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
        suspended: false,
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

  it('reports a deleted entry as not found and shows whether it is suspended', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(testEntry(1, { deletedAt: '2026-12-11T08:00:00.000Z' }));
    await entryRepository.save(testEntry(2, { suspended: true }));

    expect(await getEntry({ entryRepository }, { entryId: testUuid(1) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    const suspended = await getEntry({ entryRepository }, { entryId: testUuid(2) });
    expect(suspended.ok && suspended.entry.suspended).toBe(true);
  });
});
