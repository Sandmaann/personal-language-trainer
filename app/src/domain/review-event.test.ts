import { describe, expect, it } from 'vitest';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';
import { REVIEW_EVENT_SCHEMA_VERSION, reviewEventSchema } from './review-event';

const eventBase = {
  id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  cardId: '5d1e2c3b-4a59-4f6e-8d7c-1b2a3c4d5e6f',
  occurredAt: '2026-12-08T10:00:00.000Z',
  eventSchemaVersion: REVIEW_EVENT_SCHEMA_VERSION,
};

describe('reviewEventSchema', () => {
  it.each(['again', 'hard', 'good', 'easy'])('accepts a %s rating', (rating) => {
    const event = { ...eventBase, type: 'rating', rating, dontKnow: false };
    expect(reviewEventSchema.safeParse(event).success).toBe(true);
  });

  it('stores "don\'t know" separately from the rating', () => {
    const event = { ...eventBase, type: 'rating', rating: 'again', dontKnow: true };
    expect(reviewEventSchema.parse(event)).toMatchObject({ rating: 'again', dontKnow: true });
  });

  it('stores the chosen option of a multiple-choice answer', () => {
    const event = {
      ...eventBase,
      type: 'rating',
      rating: 'good',
      dontKnow: false,
      chosenOptionId: 'b',
    };
    expect(reviewEventSchema.parse(event)).toMatchObject({ chosenOptionId: 'b' });
  });

  it.each(['knew', 'didnt-know'])('accepts a refresh with result %s', (result) => {
    const event = { ...eventBase, type: 'refresh', result };
    expect(reviewEventSchema.safeParse(event).success).toBe(true);
  });

  it.each([
    { type: 'rating', rating: 'perfect', dontKnow: false },
    { type: 'rating', rating: 'good' },
    { type: 'refresh', result: 'maybe' },
    { type: 'skip' },
  ])('rejects %j', (fields) => {
    expect(reviewEventSchema.safeParse({ ...eventBase, ...fields }).success).toBe(false);
  });

  it.each([0, 1.5, undefined])('rejects event schema version %j', (eventSchemaVersion) => {
    const event = { ...eventBase, eventSchemaVersion, type: 'refresh', result: 'knew' };
    expect(reviewEventSchema.safeParse(event).success).toBe(false);
  });
});
