import { describe, expect, it } from 'vitest';
import { findDuplicateEntries } from '../../app/src/domain/duplicate-entries';
import { EMPTY_MEDIA, type Entry } from '../../app/src/domain/entry';
import { findEntryType, languageModuleSchema } from '../../app/src/domain/language-module';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../app/src/domain/record';
import { parseFurigana } from './furigana';
import json from './module.json';

const module = languageModuleSchema.parse(json);

function entry(n: number, entryType: string, fields: Record<string, string>): Entry {
  return {
    id: `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    entryType,
    fields,
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  };
}

function levels(entryType: string, fields: Record<string, string>, existing: Entry[]) {
  const type = findEntryType(module, entryType);
  if (!type) throw new Error(`unknown entry type ${entryType}`);
  return findDuplicateEntries(type, parseFurigana, { fields }, existing).map((m) => m.level);
}

describe('duplicates with the Japanese module', () => {
  const existing = [
    entry(1, 'vocabulary', { word: '食[た]べる', meaning: 'essen' }),
    entry(2, 'sentence', { sentence: '駅[えき]はどこですか', translation: 'Wo ist der Bahnhof?' }),
    entry(3, 'kanji', { character: '日', meaning: 'Tag, Sonne' }),
  ];

  it('warns strongly about the same vocabulary with the same reading', () => {
    expect(levels('vocabulary', { word: '食[た]べる', meaning: 'speisen' }, existing)).toEqual([
      'strong',
    ]);
  });

  it('hints lightly at the same word with another reading', () => {
    expect(levels('vocabulary', { word: '食[く]べる', meaning: 'fressen' }, existing)).toEqual([
      'light',
    ]);
  });

  it('hints lightly at the same meaning', () => {
    expect(levels('vocabulary', { word: '頂[いただ]く', meaning: 'Essen' }, existing)).toEqual([
      'light',
    ]);
  });

  it('compares sentences and kanji within their own type', () => {
    expect(
      levels('sentence', { sentence: '駅[えき] は どこですか', translation: 'x' }, existing),
    ).toEqual(['strong']);
    expect(levels('kanji', { character: '日', meaning: 'Sonne' }, existing)).toEqual(['strong']);
    expect(levels('vocabulary', { word: '日', meaning: 'x' }, existing)).toEqual([]);
  });
});
