import { describe, expect, it } from 'vitest';
import { cardSchema, EXERCISE_VARIANT, exerciseVariantSchema } from './card';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { omit } from './testing/omit';

describe('exerciseVariantSchema', () => {
  it('names free flashcard 1 and multiple choice 2', () => {
    expect(EXERCISE_VARIANT).toEqual({ freeFlashcard: '1', multipleChoice: '2' });
  });

  it.each(['1', '2', '3a', '3b', '4', '12'])('accepts %s', (variant) => {
    expect(exerciseVariantSchema.safeParse(variant).success).toBe(true);
  });

  it.each(['', '0', 'a', '3A', '3ab', ' 1'])('rejects %j', (variant) => {
    expect(exerciseVariantSchema.safeParse(variant).success).toBe(false);
  });
});

describe('cardSchema', () => {
  const card = {
    id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    createdAt: '2026-12-08T10:00:00.000Z',
    updatedAt: '2026-12-08T10:00:00.000Z',
    entryId: '5d1e2c3b-4a59-4f6e-8d7c-1b2a3c4d5e6f',
    cardType: 'vocabulary-forward',
    exerciseVariant: EXERCISE_VARIANT.multipleChoice,
  };

  it('accepts a card with entry and variant', () => {
    expect(cardSchema.safeParse(card).success).toBe(true);
  });

  it('rejects a card without exercise variant', () => {
    expect(cardSchema.safeParse(omit(card, 'exerciseVariant')).success).toBe(false);
  });

  it('rejects a card without a valid card type', () => {
    expect(cardSchema.safeParse(omit(card, 'cardType')).success).toBe(false);
    expect(cardSchema.safeParse({ ...card, cardType: 'vocabulary forward' }).success).toBe(false);
  });

  it('rejects a card without entry', () => {
    expect(cardSchema.safeParse(omit(card, 'entryId')).success).toBe(false);
  });
});
