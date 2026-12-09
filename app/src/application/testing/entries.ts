import { EMPTY_MEDIA, type Entry } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';

/** Deterministic UUID for use-case tests. */
export function testUuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
}

export function testEntry(n: number, overrides: Partial<Entry> = {}): Entry {
  return {
    id: testUuid(n),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    entryType: 'word',
    fields: { term: 'aqua', translation: 'Wasser' },
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
    ...overrides,
  };
}
