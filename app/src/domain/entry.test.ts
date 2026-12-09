import { describe, expect, it } from 'vitest';
import { EMPTY_MEDIA, entrySchema, isDeletedEntry, isStudiedEntry, type Entry } from './entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { omit } from './testing/omit';

const categoryA = '1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d';
const categoryB = '2b3c4d5e-6f7a-4b2c-9d3e-4f5a6b7c8d9e';

const entry = {
  id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  entryType: 'vocabulary',
  fields: { front: '食[た]べる', back: 'essen' },
  categoryIds: [categoryA, categoryB],
  media: EMPTY_MEDIA,
  provenance: { kind: 'manual' },
};

describe('entrySchema', () => {
  it('accepts any number of categories', () => {
    expect(entrySchema.safeParse(entry).success).toBe(true);
    expect(entrySchema.safeParse({ ...entry, categoryIds: [] }).success).toBe(true);
  });

  it('rejects an entry without a valid entry type', () => {
    expect(entrySchema.safeParse(omit(entry, 'entryType')).success).toBe(false);
    expect(entrySchema.safeParse({ ...entry, entryType: 'Vocabulary' }).success).toBe(false);
  });

  it('rejects a category id that is not a UUID', () => {
    expect(entrySchema.safeParse({ ...entry, categoryIds: ['Level: N4'] }).success).toBe(false);
  });

  it('has empty media lists for audio, image and video', () => {
    expect(EMPTY_MEDIA).toEqual({ audio: [], image: [], video: [] });
  });

  it('accepts media references', () => {
    const media = { ...EMPTY_MEDIA, audio: [{ id: categoryA }] };
    expect(entrySchema.safeParse({ ...entry, media }).success).toBe(true);
  });

  it('rejects an entry without a media field', () => {
    expect(entrySchema.safeParse(omit(entry, 'media')).success).toBe(false);
  });

  it.each([
    { kind: 'manual' },
    { kind: 'import', source: 'Anki deck', importedAt: '2026-12-08T10:00:00.000Z' },
    {
      kind: 'import',
      source: 'JMdict',
      importedAt: '2026-12-08T10:00:00.000Z',
      licence: 'CC BY-SA 4.0',
    },
    { kind: 'ai', promptVersion: 'situation-v1', generatedAt: '2026-12-08T10:00:00.000Z' },
    {
      kind: 'ai',
      promptVersion: 'situation-v1',
      generatedAt: '2026-12-08T10:00:00.000Z',
      source: 'At the doctor',
    },
  ])('accepts provenance %j', (provenance) => {
    expect(entrySchema.safeParse({ ...entry, provenance }).success).toBe(true);
  });

  it.each([
    { kind: 'scan' },
    { kind: 'import', importedAt: '2026-12-08T10:00:00.000Z' },
    { kind: 'ai', generatedAt: '2026-12-08T10:00:00.000Z' },
  ])('rejects provenance %j', (provenance) => {
    expect(entrySchema.safeParse({ ...entry, provenance }).success).toBe(false);
  });
});

describe('deleted and suspended entries', () => {
  it('accepts an entry with or without the flags', () => {
    expect(entrySchema.safeParse(entry).success).toBe(true);
    expect(
      entrySchema.safeParse({ ...entry, deletedAt: '2026-12-09T10:00:00.000Z', suspended: true })
        .success,
    ).toBe(true);
    expect(entrySchema.safeParse({ ...entry, deletedAt: 'yesterday' }).success).toBe(false);
  });

  it.each<[Pick<Entry, 'deletedAt' | 'suspended'>, boolean, boolean]>([
    [{}, false, true],
    [{ suspended: false }, false, true],
    [{ suspended: true }, false, false],
    [{ deletedAt: '2026-12-09T10:00:00.000Z' }, true, false],
    [{ deletedAt: '2026-12-09T10:00:00.000Z', suspended: true }, true, false],
  ])('%j: deleted %s, studied %s', (flags, deleted, studied) => {
    expect(isDeletedEntry(flags)).toBe(deleted);
    expect(isStudiedEntry(flags)).toBe(studied);
  });
});
