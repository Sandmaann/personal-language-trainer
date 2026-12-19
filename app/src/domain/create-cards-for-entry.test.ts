import { describe, expect, it } from 'vitest';
import { cardSchema } from './card';
import { createCardsForEntry } from './create-cards-for-entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { createTestLanguageModule } from './testing/language-module';

const module = createTestLanguageModule();
const CREATED_AT = '2026-12-09T10:00:00.000Z';

function entryOfType(entryType: string) {
  return {
    id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    entryType,
  };
}

function sequentialIds(): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `00000000-0000-4000-8000-${next.toString().padStart(12, '0')}`;
  };
}

function create(entryType: string, cardTypeIds: string[], cardModule = module) {
  return createCardsForEntry(
    cardModule,
    entryOfType(entryType),
    cardTypeIds,
    sequentialIds(),
    CREATED_AT,
  );
}

describe('createCardsForEntry', () => {
  it('creates one card per chosen card type, in module order', () => {
    const cards = create('word', ['word-backward', 'word-forward']);

    expect(cards).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000001',
        userId: LOCAL_USER_ID,
        languagePair: DEFAULT_LANGUAGE_PAIR,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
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

  it('creates only the chosen card types', () => {
    expect(create('word', ['word-backward']).map((card) => card.cardType)).toEqual([
      'word-backward',
    ]);
  });

  it('ignores card types of other entry types and duplicates', () => {
    expect(
      create('symbol', ['word-forward', 'symbol-read', 'symbol-read']).map((card) => card.cardType),
    ).toEqual(['symbol-read']);
  });

  it('creates no card for an entry type without card types', () => {
    expect(create('unknown', ['word-forward'])).toEqual([]);
  });

  it('takes the exercise variant from the card type', () => {
    const multipleChoice = createTestLanguageModule();
    multipleChoice.cardTypes = multipleChoice.cardTypes.map((type) => ({
      ...type,
      exerciseVariant: '2',
    }));
    const cards = create('symbol', ['symbol-read'], multipleChoice);
    expect(cards.map((card) => card.exerciseVariant)).toEqual(['2']);
  });
});
