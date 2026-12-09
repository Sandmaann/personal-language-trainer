import { describe, expect, it } from 'vitest';
import { duplicateKeyFields, findDuplicateEntries } from './duplicate-entries';
import { EMPTY_MEDIA, type Entry } from './entry';
import { plainRubyText, type RubySegment } from './language-extensions';
import type { EntryType } from './language-module';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { at } from './testing/at';
import { createTestLanguageModule } from './testing/language-module';

const module = createTestLanguageModule();
const wordType = at(module.entryTypes, 0);
const symbolType = at(module.entryTypes, 1);

/** `ab[xy]` → ruby base `ab`, reading `xy`; enough notation for the comparison. */
function parseBrackets(text: string): RubySegment[] {
  return [...text.matchAll(/([^[\]]+)\[([^\]]+)\]|([^[\]]+)/gu)].map((match) =>
    match[3] !== undefined
      ? { kind: 'text', text: match[3] }
      : { kind: 'ruby', base: match[1] ?? '', reading: match[2] ?? '' },
  );
}

let counter = 0;
function entry(fields: Record<string, string>, overrides: Partial<Entry> = {}): Entry {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${counter.toString().padStart(12, '0')}`,
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    entryType: 'word',
    fields,
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
    ...overrides,
  };
}

const find = (
  fields: Record<string, string>,
  entries: readonly Entry[],
  options: { type?: EntryType; excludeEntryId?: string } = {},
) =>
  findDuplicateEntries(
    options.type ?? wordType,
    parseBrackets,
    { fields, ...(options.excludeEntryId && { excludeEntryId: options.excludeEntryId }) },
    entries,
  );

describe('duplicateKeyFields', () => {
  it('uses the first required target field as main and the first required source field as answer', () => {
    expect(duplicateKeyFields(wordType)).toEqual({ main: 'term', answer: 'translation' });
  });

  it('has no answer field when the entry type has no required source field', () => {
    expect(duplicateKeyFields(symbolType)).toEqual({ main: 'glyph' });
  });

  it('skips optional fields', () => {
    const type: EntryType = {
      ...wordType,
      fields: [
        { id: 'hint', label: { en: 'Hint' }, required: false, language: 'target', furigana: false },
        ...wordType.fields,
      ],
    };
    expect(duplicateKeyFields(type).main).toBe('term');
  });

  it('has no fields without required fields', () => {
    const type: EntryType = {
      ...wordType,
      fields: wordType.fields.map((field) => ({ ...field, required: false })),
    };
    expect(duplicateKeyFields(type)).toEqual({});
  });
});

describe('findDuplicateEntries', () => {
  it('warns strongly about the same main field including its reading', () => {
    const existing = entry({ term: 'ab[xy]', translation: 'one' });
    expect(find({ term: 'ab[xy]', translation: 'other' }, [existing])).toEqual([
      { entryId: existing.id, level: 'strong' },
    ]);
  });

  it('ignores spaces in the main field', () => {
    const existing = entry({ term: 'ab [xy]', translation: 'one' });
    expect(find({ term: ' ab[xy] ', translation: 'two' }, [existing])).toMatchObject([
      { level: 'strong' },
    ]);
  });

  it('warns lightly about the same written form with another reading', () => {
    const existing = entry({ term: 'ab[xy]', translation: 'one' });
    expect(find({ term: 'ab[zz]', translation: 'two' }, [existing])).toEqual([
      { entryId: existing.id, level: 'light' },
    ]);
  });

  it('warns lightly about the same written form without notation', () => {
    const existing = entry({ term: 'ab[xy]', translation: 'one' });
    expect(find({ term: 'ab', translation: 'two' }, [existing])).toMatchObject([
      { level: 'light' },
    ]);
  });

  it('warns lightly about the same answer, ignoring case and spaces', () => {
    const existing = entry({ term: 'cd', translation: 'Water' });
    expect(find({ term: 'ef', translation: ' water ' }, [existing])).toEqual([
      { entryId: existing.id, level: 'light' },
    ]);
  });

  it('does not warn about different entries', () => {
    expect(
      find({ term: 'ab', translation: 'one' }, [entry({ term: 'cd', translation: 'two' })]),
    ).toEqual([]);
  });

  it('does not match missing fields', () => {
    const existing = entry({ note: 'n' });
    expect(find({ note: 'm' }, [existing])).toEqual([]);
  });

  it('ignores several spaces and line breaks between parts', () => {
    const existing = entry({ term: 'a  b\nc', translation: 'one' });
    expect(find({ term: 'abc', translation: 'two' }, [existing])).toMatchObject([
      { level: 'strong' },
    ]);
  });

  it('keeps the text between spaces', () => {
    const existing = entry({ term: 'ab cd', translation: 'one' });
    expect(find({ term: 'abcd', translation: 'two' }, [existing])).toMatchObject([
      { level: 'strong' },
    ]);
    expect(find({ term: 'ab', translation: 'two' }, [existing])).toEqual([]);
  });

  it('does not match empty fields', () => {
    const existing = entry({ term: '', translation: '' });
    expect(find({ term: '', translation: '' }, [existing])).toEqual([]);
  });

  it('compares only entries of the same type, even with the same field names', () => {
    const other = entry({ term: 'ab', translation: 'one' }, { entryType: 'symbol' });
    expect(find({ term: 'ab', translation: 'one' }, [other])).toEqual([]);
  });

  it('compares only entries of the same type', () => {
    const symbol = entry({ glyph: 'ab' }, { entryType: 'symbol' });
    expect(find({ term: 'ab', translation: 'one' }, [symbol])).toEqual([]);
  });

  it('leaves out the entry being edited', () => {
    const existing = entry({ term: 'ab', translation: 'one' });
    expect(
      find({ term: 'ab', translation: 'one' }, [existing], { excludeEntryId: existing.id }),
    ).toEqual([]);
  });

  it('lists strong matches before light ones', () => {
    const light = entry({ term: 'gh', translation: 'one' });
    const strong = entry({ term: 'ab', translation: 'two' });
    expect(find({ term: 'ab', translation: 'one' }, [light, strong])).toEqual([
      { entryId: strong.id, level: 'strong' },
      { entryId: light.id, level: 'light' },
    ]);
  });

  it('keeps the order within one level', () => {
    const first = entry({ term: 'x1', translation: 'same' });
    const second = entry({ term: 'x2', translation: 'same' });
    expect(find({ term: 'y', translation: 'same' }, [first, second]).map((m) => m.entryId)).toEqual(
      [first.id, second.id],
    );
  });

  it('compares the written form of mixed text with plain text', () => {
    const existing = entry({ term: 'ab[xy]cd', translation: 'one' });
    expect(find({ term: 'abcd', translation: 'two' }, [existing])).toMatchObject([
      { level: 'light' },
    ]);
  });

  it('does not match different entries of a type without an answer field', () => {
    const existing = entry({ glyph: 'ab' }, { entryType: 'symbol' });
    expect(find({ glyph: 'cd' }, [existing], { type: symbolType })).toEqual([]);
  });

  it('compares the main field without an answer field', () => {
    const existing = entry({ glyph: 'ab' }, { entryType: 'symbol' });
    expect(find({ glyph: 'ab' }, [existing], { type: symbolType })).toMatchObject([
      { level: 'strong' },
    ]);
  });

  it('works without a ruby parser, comparing the text as is', () => {
    const existing = entry({ term: 'ab[xy]', translation: 'one' });
    expect(
      findDuplicateEntries(
        wordType,
        plainRubyText,
        { fields: { term: 'ab', translation: 'two' } },
        [existing],
      ),
    ).toEqual([]);
  });
});

describe('findDuplicateEntries with deleted and suspended entries', () => {
  it('ignores deleted entries but still warns about suspended ones', () => {
    const deleted = entry({ term: 'ab[xy]' }, { deletedAt: '2026-12-11T08:00:00.000Z' });
    const suspended = entry({ term: 'ab[xy]' }, { suspended: true });
    expect(find({ term: 'ab[xy]' }, [deleted, suspended])).toEqual([
      { entryId: suspended.id, level: 'strong' },
    ]);
  });
});
