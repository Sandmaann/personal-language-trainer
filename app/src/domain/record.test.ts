import { describe, expect, it } from 'vitest';
import { cardSchema } from './card';
import { categorySchema } from './category';
import { entrySchema, EMPTY_MEDIA } from './entry';
import { profileSchema } from './profile';
import { baseRecordSchema, DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { reviewEventSchema } from './review-event';
import { DEFAULT_SETTINGS_VALUES, settingsSchema } from './settings';
import { omit } from './testing/omit';

const base = {
  id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
};
const otherId = '5d1e2c3b-4a59-4f6e-8d7c-1b2a3c4d5e6f';

const validRecords = {
  entry: [
    entrySchema,
    {
      ...base,
      entryType: 'word',
      fields: {},
      categoryIds: [],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    },
  ],
  card: [cardSchema, { ...base, entryId: otherId, cardType: 'word-forward', exerciseVariant: '1' }],
  reviewEvent: [
    reviewEventSchema,
    {
      ...base,
      type: 'refresh',
      cardId: otherId,
      occurredAt: base.createdAt,
      eventSchemaVersion: 1,
      result: 'knew',
    },
  ],
  category: [
    categorySchema,
    { ...base, name: 'N4', group: 'Level', kind: 'system', parentId: null },
  ],
  settings: [settingsSchema, { ...base, ...DEFAULT_SETTINGS_VALUES }],
  profile: [profileSchema, { ...base, level: null }],
} as const;

describe('base record fields', () => {
  it('accepts a complete base record', () => {
    expect(baseRecordSchema.safeParse(base).success).toBe(true);
  });

  describe.each(Object.entries(validRecords))('%s', (_name, [schema, record]) => {
    it('accepts a valid record', () => {
      expect(schema.safeParse(record).success).toBe(true);
    });

    it.each(['id', 'userId', 'languagePair', 'createdAt', 'updatedAt'])(
      'rejects a record without %s',
      (field) => {
        expect(schema.safeParse(omit(record, field)).success).toBe(false);
      },
    );
  });

  it('rejects an id that is not a UUID', () => {
    expect(baseRecordSchema.safeParse({ ...base, id: 'entry-1' }).success).toBe(false);
  });

  it('rejects an empty userId', () => {
    expect(baseRecordSchema.safeParse({ ...base, userId: '' }).success).toBe(false);
  });

  it('rejects a timestamp that is not ISO 8601', () => {
    expect(baseRecordSchema.safeParse({ ...base, createdAt: '08.12.2026' }).success).toBe(false);
  });

  it.each([
    [{ source: 'de', target: 'ja' }, true],
    [{ source: 'pt-BR', target: 'ja' }, true],
    [{ source: 'German', target: 'ja' }, false],
    [{ source: 'de' }, false],
  ])('validates language pair %j', (languagePair, valid) => {
    expect(baseRecordSchema.safeParse({ ...base, languagePair }).success).toBe(valid);
  });
});
