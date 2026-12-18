import { describe, expect, it } from 'vitest';
import { cardSchema } from './card';
import { createCardsForEntry } from './create-cards-for-entry';
import { EMPTY_MEDIA, type Entry } from './entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { createTestLanguageModule } from './testing/language-module';

const module = createTestLanguageModule();

function entryOfType(entryType: string): Entry {
  return {
    id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-09T10:00:00.000Z',
    updatedAt: '2026-12-09T11:00:00.000Z',
    entryType,
    fields: {},
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  };
}

function sequentialIds(): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `00000000-0000-4000-8000-${next.toString().padStart(12, '0')}`;
  };
}

describe('createCardsForEntry', () => {
  it('creates one card per configured card type, in module order', () => {
    const cards = createCardsForEntry(module, entryOfType('word'), sequentialIds());

    expect(cards).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000001',
        userId: LOCAL_USER_ID,
        languagePair: DEFAULT_LANGUAGE_PAIR,
        createdAt: '2026-12-09T10:00:00.000Z',
        updatedAt: '2026-12-09T10:00:00.000Z',
        entryId: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
        cardType: 'word-forward',
        exerciseVariant: '1',
      },
      expect.objectContaining({
        id: '00000000-0000-4000-8000-000000000002',
        cardType: 'word-backward',
      }),
    ]);
    expect(cards.every((card) => cardSchema.safeParse(card).success)).toBe(true);
  });

  it('creates a single card for an entry type with one card type', () => {
    const cards = createCardsForEntry(module, entryOfType('symbol'), sequentialIds());
    expect(cards.map((card) => card.cardType)).toEqual(['symbol-read']);
  });

  it('leaves out card types the module does not create by default', () => {
    const recognitionOnly = createTestLanguageModule();
    recognitionOnly.cardTypes = recognitionOnly.cardTypes.map((type) =>
      type.id === 'word-backward' ? { ...type, createdByDefault: false } : type,
    );
    const cards = createCardsForEntry(recognitionOnly, entryOfType('word'), sequentialIds());
    expect(cards.map((card) => card.cardType)).toEqual(['word-forward']);
  });

  it('creates no card for an entry type without card types', () => {
    expect(createCardsForEntry(module, entryOfType('unknown'), sequentialIds())).toEqual([]);
  });

  it('takes the exercise variant from the card type', () => {
    const multipleChoice = createTestLanguageModule();
    multipleChoice.cardTypes = multipleChoice.cardTypes.map((type) => ({
      ...type,
      exerciseVariant: '2',
    }));
    const cards = createCardsForEntry(multipleChoice, entryOfType('symbol'), sequentialIds());
    expect(cards.map((card) => card.exerciseVariant)).toEqual(['2']);
  });
});
