import { describe, expect, it } from 'vitest';
import { resolveUiLanguage } from './ui-language';

describe('resolveUiLanguage', () => {
  it.each([
    ['de', ['en-US']],
    ['en', ['de-DE']],
  ] as const)('uses the explicit setting %s regardless of the browser', (setting, browser) => {
    expect(resolveUiLanguage(setting, browser)).toBe(setting);
  });

  it.each([
    [['de-AT', 'en'], 'de'],
    [['DE'], 'de'],
    [['fr-FR', 'en-GB', 'de'], 'en'],
    [['fr', 'ja', 'de-CH'], 'de'],
    [['fr', 'ja'], 'en'],
    [[], 'en'],
  ])('resolves system with browser languages %j to %s', (browser, expected) => {
    expect(resolveUiLanguage('system', browser)).toBe(expected);
  });
});
