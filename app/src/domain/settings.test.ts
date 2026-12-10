import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS_VALUES,
  hardCountsAsKnown,
  newCardsPerDay,
  parseNewCardsPerDay,
  preselectsRecentCategories,
  settingsValuesSchema,
  showsSummaryPart,
  SUMMARY_PARTS,
} from './settings';

describe('settingsValuesSchema', () => {
  it('defaults language and theme to the system setting', () => {
    expect(DEFAULT_SETTINGS_VALUES).toEqual({ uiLanguage: 'system', theme: 'system' });
  });

  it.each([
    [{ uiLanguage: 'de', theme: 'dark' }, true],
    [{ uiLanguage: 'en', theme: 'light' }, true],
    [{ uiLanguage: 'ja', theme: 'light' }, false],
    [{ uiLanguage: 'de', theme: 'blue' }, false],
    [{ uiLanguage: 'de', theme: 'dark', newCardsPerDay: 0 }, true],
    [{ uiLanguage: 'de', theme: 'dark', newCardsPerDay: 100 }, true],
    [{ uiLanguage: 'de', theme: 'dark', newCardsPerDay: 101 }, false],
    [{ uiLanguage: 'de', theme: 'dark', newCardsPerDay: -1 }, false],
    [{ uiLanguage: 'de', theme: 'dark', newCardsPerDay: 2.5 }, false],
  ])('validates %j', (values, valid) => {
    expect(settingsValuesSchema.safeParse(values).success).toBe(valid);
  });
});

describe('hardCountsAsKnown', () => {
  it('is on until the learner switches it off', () => {
    expect(hardCountsAsKnown(DEFAULT_SETTINGS_VALUES)).toBe(true);
    expect(hardCountsAsKnown({ ...DEFAULT_SETTINGS_VALUES, hardCountsAsKnown: false })).toBe(false);
  });
});

describe('showsSummaryPart', () => {
  it('shows every part until the learner hides it', () => {
    expect(SUMMARY_PARTS.every((part) => showsSummaryPart(DEFAULT_SETTINGS_VALUES, part))).toBe(
      true,
    );
    const values = { ...DEFAULT_SETTINGS_VALUES, hiddenSummaryParts: ['time' as const] };
    expect(showsSummaryPart(values, 'time')).toBe(false);
    expect(showsSummaryPart(values, 'help')).toBe(true);
  });

  it('accepts only known parts', () => {
    expect(
      settingsValuesSchema.safeParse({ ...DEFAULT_SETTINGS_VALUES, hiddenSummaryParts: ['x'] })
        .success,
    ).toBe(false);
  });
});

describe('preselectsRecentCategories', () => {
  it('is on until the learner switches it off', () => {
    expect(preselectsRecentCategories(DEFAULT_SETTINGS_VALUES)).toBe(true);
    expect(
      preselectsRecentCategories({ ...DEFAULT_SETTINGS_VALUES, preselectRecentCategories: true }),
    ).toBe(true);
    expect(
      preselectsRecentCategories({ ...DEFAULT_SETTINGS_VALUES, preselectRecentCategories: false }),
    ).toBe(false);
  });
});

describe('newCardsPerDay', () => {
  it('is 10 until the learner changes it', () => {
    expect(newCardsPerDay(DEFAULT_SETTINGS_VALUES)).toBe(10);
    expect(newCardsPerDay({ ...DEFAULT_SETTINGS_VALUES, newCardsPerDay: 0 })).toBe(0);
  });
});

describe('parseNewCardsPerDay', () => {
  it.each([
    ['0', 0],
    ['25', 25],
    [' 100 ', 100],
    ['101', undefined],
    ['-1', undefined],
    ['2.5', undefined],
    ['', undefined],
    ['1e2', undefined],
  ])('reads %j as %s', (text, expected) => {
    expect(parseNewCardsPerDay(text)).toBe(expected);
  });
});
