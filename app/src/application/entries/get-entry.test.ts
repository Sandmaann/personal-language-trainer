import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import type { Card } from '../../domain/card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { testEntry, testUuid } from '../testing/entries';
import { getEntry } from './get-entry';

function setup() {
  return {
    entryRepository: createInMemoryEntryRepository(),
    cardRepository: createInMemoryCardRepository(),
    languageModule: createTestLanguageModule(),
  };
}

function card(n: number, cardType: string, overrides: Partial<Card> = {}): Card {
  return {
    id: testUuid(n),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    entryId: testUuid(1),
    cardType,
    exerciseVariant: '1',
    ...overrides,
  };
}

describe('getEntry', () => {
  it('returns the entry for display with its active card types', async () => {
    const dependencies = setup();
    await dependencies.entryRepository.save(testEntry(1, { categoryIds: [testUuid(100)] }));
    await dependencies.cardRepository.save(card(11, 'word-backward'));
    await dependencies.cardRepository.save(card(12, 'word-forward', { suspended: true }));

    expect(await getEntry(dependencies, { entryId: testUuid(1) })).toEqual({
      ok: true,
      entry: {
        id: testUuid(1),
        entryType: 'word',
        fields: { term: 'aqua', translation: 'Wasser' },
        categoryIds: [testUuid(100)],
        suspended: false,
        cardTypes: ['word-backward'],
      },
    });
  });

  it('lists active card types in module order', async () => {
    const dependencies = setup();
    await dependencies.entryRepository.save(testEntry(1));
    await dependencies.cardRepository.save(card(11, 'word-backward'));
    await dependencies.cardRepository.save(card(12, 'word-forward', { suspended: false }));

    const result = await getEntry(dependencies, { entryId: testUuid(1) });
    expect(result.ok && result.entry.cardTypes).toEqual(['word-forward', 'word-backward']);
  });

  it.each([testUuid(2), 'not-a-uuid', ''])('reports %j as not found', async (entryId) => {
    const dependencies = setup();
    await dependencies.entryRepository.save(testEntry(1));
    expect(await getEntry(dependencies, { entryId })).toEqual({
      ok: false,
      error: 'not-found',
    });
  });

  it('reports a deleted entry as not found and shows whether it is suspended', async () => {
    const dependencies = setup();
    await dependencies.entryRepository.save(
      testEntry(1, { deletedAt: '2026-12-11T08:00:00.000Z' }),
    );
    await dependencies.entryRepository.save(testEntry(2, { suspended: true }));

    expect(await getEntry(dependencies, { entryId: testUuid(1) })).toEqual({
      ok: false,
      error: 'not-found',
    });
    const suspended = await getEntry(dependencies, { entryId: testUuid(2) });
    expect(suspended.ok && suspended.entry.suspended).toBe(true);
  });
});
