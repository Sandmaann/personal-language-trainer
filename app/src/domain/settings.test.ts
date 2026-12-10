import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS_VALUES,
  preselectsRecentCategories,
  settingsValuesSchema,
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
  ])('validates %j', (values, valid) => {
    expect(settingsValuesSchema.safeParse(values).success).toBe(valid);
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
