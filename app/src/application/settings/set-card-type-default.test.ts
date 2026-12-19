import { describe, expect, it } from 'vitest';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { at } from '../../domain/testing/at';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { setCardTypeDefault } from './set-card-type-default';

function setup() {
  const settingsRepository = createInMemorySettingsRepository();
  const dependencies = {
    settingsRepository,
    clock: createFixedClock('2026-12-08T10:00:00.000Z'),
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
    languageModule: createTestLanguageModule(),
  };
  const stored = async () => (await settingsRepository.get(LOCAL_USER_ID))?.cardTypeDefaults;
  return { dependencies, stored };
}

describe('setCardTypeDefault', () => {
  it('stores a choice and builds on the stored settings, keeping other entry types', async () => {
    const { dependencies, stored } = setup();
    const languageModule = createTestLanguageModule();
    languageModule.cardTypes = [
      ...languageModule.cardTypes,
      { ...at(languageModule.cardTypes, 2), id: 'symbol-write' },
    ];
    const withTwoSymbols = { ...dependencies, languageModule };

    await setCardTypeDefault(withTwoSymbols, { entryType: 'symbol', cardTypes: ['symbol-read'] });
    await setCardTypeDefault(withTwoSymbols, {
      entryType: 'word',
      cardTypes: ['word-backward'],
    });

    expect(await stored()).toEqual({ symbol: ['symbol-read'], word: ['word-backward'] });
  });

  it('stores nothing when the choice equals the module default or is reset', async () => {
    const { dependencies, stored } = setup();
    await setCardTypeDefault(dependencies, { entryType: 'word', cardTypes: ['word-forward'] });

    await setCardTypeDefault(dependencies, {
      entryType: 'word',
      cardTypes: ['word-backward', 'word-forward'],
    });
    expect(await stored()).toBeUndefined();

    await setCardTypeDefault(dependencies, { entryType: 'word', cardTypes: ['word-forward'] });
    await setCardTypeDefault(dependencies, { entryType: 'word', cardTypes: null });
    expect(await stored()).toBeUndefined();
  });

  it.each([[['symbol-read']], [['word-removed']], [['word-forward', 'symbol-read']], [[]]])(
    'throws on the card types %j and stores nothing',
    async (cardTypes) => {
      const { dependencies, stored } = setup();
      await expect(
        setCardTypeDefault(dependencies, { entryType: 'word', cardTypes }),
      ).rejects.toThrow();
      expect(await stored()).toBeUndefined();
    },
  );
});
