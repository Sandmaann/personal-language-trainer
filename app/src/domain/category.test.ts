import { describe, expect, it } from 'vitest';
import {
  CATEGORY_TEXT_MAX_LENGTH,
  categorySchema,
  findMatchingCategory,
  parseCategoryInput,
} from './category';
import type { SystemCategory } from './language-module';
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

describe('categorySchema hidden', () => {
  it('accepts a hidden flag and leaves it optional', () => {
    expect(categorySchema.safeParse({ ...category, hidden: true }).success).toBe(true);
    expect(categorySchema.parse(category)).not.toHaveProperty('hidden');
  });
});

describe('parseCategoryInput', () => {
  it.each([
    ['Topic: Doctor', { group: 'Topic', name: 'Doctor' }],
    ['  Topic :  Doctor ', { group: 'Topic', name: 'Doctor' }],
    ['Doctor', { group: null, name: 'Doctor' }],
    [': N4', { group: null, name: 'N4' }],
    ['Time: 10:30', { group: 'Time', name: '10:30' }],
    ['料理', { group: null, name: '料理' }],
  ])('reads %j', (text, value) => {
    expect(parseCategoryInput(text)).toEqual({ ok: true, value });
  });

  it.each(['', '   ', 'Topic:', 'Topic:  '])('rejects %j as empty', (text) => {
    expect(parseCategoryInput(text)).toEqual({ ok: false, error: 'empty' });
  });

  it('limits the length', () => {
    expect(parseCategoryInput('a'.repeat(CATEGORY_TEXT_MAX_LENGTH)).ok).toBe(true);
    expect(parseCategoryInput(` ${'a'.repeat(CATEGORY_TEXT_MAX_LENGTH)} `).ok).toBe(true);
    expect(parseCategoryInput('a'.repeat(CATEGORY_TEXT_MAX_LENGTH + 1))).toEqual({
      ok: false,
      error: 'too-long',
    });
  });
});

describe('findMatchingCategory', () => {
  const n4: SystemCategory = {
    id: 'eba6cb4d-5dac-4b95-88f2-05ce0232b0ad',
    group: { en: 'Level', de: 'Niveau' },
    name: { en: 'N4' },
  };
  const verb: SystemCategory = {
    id: '1c1a8a77-0b0e-4f3e-9f61-3d6c1d2a9b10',
    group: null,
    name: { en: 'Verb', de: 'Verb (de)' },
  };
  const categories = [
    { id: n4.id, group: 'Level', name: 'N4' },
    { id: verb.id, group: null, name: 'Verb' },
    { id: 'own-doctor', group: 'Topic', name: 'Doctor' },
    { id: 'own-food', group: null, name: '料理' },
  ];
  const find = (group: string | null, name: string) =>
    findMatchingCategory(categories, { group, name }, [n4, verb])?.id;

  it('matches group and value, ignoring case', () => {
    expect(find('topic', 'DOCTOR')).toBe('own-doctor');
    expect(find(null, '料理')).toBe('own-food');
  });

  it('keeps value-only and grouped categories apart', () => {
    expect(find(null, 'Doctor')).toBeUndefined();
    expect(find('Topi', 'cDoctor')).toBeUndefined();
    expect(find('Topic', '料理')).toBeUndefined();
  });

  it('matches system categories in every module language', () => {
    expect(find('Level', 'n4')).toBe(n4.id);
    expect(find('Niveau', 'N4')).toBe(n4.id);
    expect(find(null, 'verb (de)')).toBe(verb.id);
  });

  it('does not translate own categories', () => {
    expect(
      findMatchingCategory(
        [{ id: 'own', group: 'Level', name: 'N4' }],
        { group: 'Niveau', name: 'N4' },
        [n4],
      ),
    ).toBeUndefined();
  });
});
