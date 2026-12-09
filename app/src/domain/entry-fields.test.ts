import { describe, expect, it } from 'vitest';
import { validateEntryFields } from './entry-fields';
import { createTestLanguageModule } from './testing/language-module';

const module = createTestLanguageModule();

describe('validateEntryFields', () => {
  it('accepts required fields with text and known optional fields', () => {
    expect(validateEntryFields(module, 'word', { term: 'aqua', translation: 'Wasser' })).toEqual(
      [],
    );
    expect(
      validateEntryFields(module, 'word', { term: 'aqua', translation: 'Wasser', note: '' }),
    ).toEqual([]);
  });

  it('reports an unknown entry type', () => {
    expect(validateEntryFields(module, 'missing', { term: 'aqua' })).toEqual([
      { reason: 'unknown-entry-type' },
    ]);
  });

  it.each([
    ['missing', { translation: 'Wasser' }],
    ['empty', { term: '', translation: 'Wasser' }],
    ['blank', { term: '  \n', translation: 'Wasser' }],
  ])('reports a %s required field', (_, fields) => {
    expect(validateEntryFields(module, 'word', fields)).toEqual([
      { reason: 'missing-field', field: 'term' },
    ]);
  });

  it('reports unknown fields, also from another entry type', () => {
    expect(
      validateEntryFields(module, 'word', { term: 'aqua', translation: 'Wasser', glyph: 'a' }),
    ).toEqual([{ reason: 'unknown-field', field: 'glyph' }]);
  });

  it('reports all problems at once, missing before unknown', () => {
    expect(validateEntryFields(module, 'word', { colour: 'blue' })).toEqual([
      { reason: 'missing-field', field: 'term' },
      { reason: 'missing-field', field: 'translation' },
      { reason: 'unknown-field', field: 'colour' },
    ]);
  });
});
