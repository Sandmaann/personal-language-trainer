import { describe, expect, it } from 'vitest';
import { createI18n } from './i18n';
import de from './locales/de.json';
import en from './locales/en.json';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('createI18n', () => {
  it('translates into the chosen language', () => {
    expect(createI18n('de').t('settings.heading')).toBe('Einstellungen');
    expect(createI18n('en').t('settings.heading')).toBe('Settings');
  });

  it('falls back to English for a key missing in German', () => {
    const i18n = createI18n('de', {
      en: { translation: { greeting: 'Hello', farewell: 'Goodbye' } },
      de: { translation: { greeting: 'Hallo' } },
    });

    // The keys of this fixture are not in en.json, so use the untyped signature.
    const t = i18n.t.bind(i18n) as (key: string) => string;
    expect(t('greeting')).toBe('Hallo');
    expect(t('farewell')).toBe('Goodbye');
  });

  it('keeps separate instances independent', async () => {
    const first = createI18n('en');
    const second = createI18n('en');

    await second.changeLanguage('de');

    expect(first.language).toBe('en');
    expect(second.language).toBe('de');
  });
});

describe('language files', () => {
  it('has every English key in German and no extra ones', () => {
    // Compile-time check as well: de.json must have the shape of en.json.
    const typed: typeof en = de;
    expect(keyPaths(typed).sort()).toEqual(keyPaths(en).sort());
  });

  it('has no empty texts', () => {
    const empty = [en, de].flatMap((file) =>
      keyPaths(file).filter((path) => {
        const text = path
          .split('.')
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], file);
        return typeof text !== 'string' || text.trim() === '';
      }),
    );
    expect(empty).toEqual([]);
  });
});
