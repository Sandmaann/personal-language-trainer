import { describe, expect, it } from 'vitest';
import { categorySchema } from './category';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './record';

const category = {
  id: '0b6f3a52-6f8e-4a51-9d3c-6a7d2f1e8c01',
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  name: 'Doctor',
  group: 'Topic',
  kind: 'own',
  parentId: null,
};

describe('categorySchema', () => {
  it('accepts group and value', () => {
    expect(categorySchema.safeParse(category).success).toBe(true);
  });

  it('accepts a value-only category', () => {
    expect(categorySchema.safeParse({ ...category, group: null }).success).toBe(true);
  });

  it.each(['system', 'own'])('accepts kind %s', (kind) => {
    expect(categorySchema.safeParse({ ...category, kind }).success).toBe(true);
  });

  it('rejects an unknown kind', () => {
    expect(categorySchema.safeParse({ ...category, kind: 'shared' }).success).toBe(false);
  });

  it('rejects an empty name', () => {
    expect(categorySchema.safeParse({ ...category, name: '' }).success).toBe(false);
  });

  it('keeps the parent field reserved and unused', () => {
    const withParent = { ...category, parentId: '5d1e2c3b-4a59-4f6e-8d7c-1b2a3c4d5e6f' };
    expect(categorySchema.safeParse(withParent).success).toBe(false);
  });
});
