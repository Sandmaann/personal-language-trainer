import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { testUuid } from '../testing/entries';
import { getCardTypeDefaults } from './card-type-defaults';

const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function setup() {
  const dependencies = {
    categoryRepository: createInMemoryCategoryRepository(),
    settingsRepository: createInMemorySettingsRepository(),
    languageModule: createTestLanguageModule(),
    userId: LOCAL_USER_ID,
  };
  return dependencies;
}

describe('getCardTypeDefaults', () => {
  it('returns the module default without settings or categories', async () => {
    expect(await getCardTypeDefaults(setup(), { entryType: 'word', categoryIds: [] })).toEqual({
      cardTypes: ['word-forward', 'word-backward'],
    });
  });

  it('combines the rules of the given categories and ignores the others', async () => {
    const dependencies = setup();
    const category = (n: number, cardTypes: string[]) => ({
      ...record,
      id: testUuid(n),
      name: `C${String(n)}`,
      group: null,
      kind: 'own' as const,
      parentId: null,
      cardTypes: { word: cardTypes },
    });
    await dependencies.categoryRepository.save(category(1, ['word-forward']));
    await dependencies.categoryRepository.save(category(2, ['word-backward']));
    await dependencies.settingsRepository.save({
      ...record,
      id: testUuid(9),
      uiLanguage: 'system',
      theme: 'system',
      cardTypeDefaults: { word: ['word-backward'] },
    });

    expect(
      await getCardTypeDefaults(dependencies, { entryType: 'word', categoryIds: [testUuid(1)] }),
    ).toEqual({ cardTypes: ['word-forward'] });
    expect(
      await getCardTypeDefaults(dependencies, {
        entryType: 'word',
        categoryIds: [testUuid(1), testUuid(2)],
      }),
    ).toEqual({ cardTypes: ['word-forward', 'word-backward'] });
    expect(await getCardTypeDefaults(dependencies, { entryType: 'word', categoryIds: [] })).toEqual(
      { cardTypes: ['word-backward'] },
    );
  });
});
