import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from './i18n/i18n';
import { useModuleLabel } from './module-label';

function labelIn(language: 'en' | 'de') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={createI18n(language)}>{children}</I18nextProvider>
  );
  return renderHook(useModuleLabel, { wrapper }).result.current;
}

describe('useModuleLabel', () => {
  it('uses the German label in German and English otherwise', () => {
    expect(labelIn('de')({ en: 'Word', de: 'Wort' })).toBe('Wort');
    expect(labelIn('en')({ en: 'Word', de: 'Wort' })).toBe('Word');
  });

  it('falls back to English when the German label is missing', () => {
    expect(labelIn('de')({ en: 'Word' })).toBe('Word');
  });
});
