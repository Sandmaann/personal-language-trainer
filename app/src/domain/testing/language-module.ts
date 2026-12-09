import type { LanguageModule } from '../language-module';

/**
 * Test helper: an invented language module, so domain and use-case tests prove that the core
 * works with any module and knows nothing about Japanese.
 */
export function createTestLanguageModule(): LanguageModule {
  return {
    formatVersion: 1,
    language: 'xx',
    entryTypes: [
      {
        id: 'word',
        label: { en: 'Word', de: 'Wort' },
        fields: [
          { id: 'term', label: { en: 'Term' }, required: true, language: 'target', furigana: true },
          {
            id: 'translation',
            label: { en: 'Translation' },
            required: true,
            language: 'source',
            furigana: false,
          },
          {
            id: 'note',
            label: { en: 'Note' },
            required: false,
            language: 'source',
            furigana: false,
          },
        ],
      },
      {
        id: 'symbol',
        label: { en: 'Symbol' },
        fields: [
          {
            id: 'glyph',
            label: { en: 'Glyph' },
            required: true,
            language: 'target',
            furigana: false,
          },
        ],
      },
    ],
    cardTypes: [
      {
        id: 'word-forward',
        entryType: 'word',
        label: { en: 'Word forward' },
        exerciseVariant: '1',
        stages: [
          { kind: 'question', fields: [{ field: 'term', furigana: false }] },
          {
            kind: 'help',
            label: { en: 'Reading' },
            fields: [{ field: 'term', furigana: true }],
          },
          { kind: 'answer', fields: [{ field: 'translation', furigana: false }] },
          { kind: 'extra', label: { en: 'Note' }, fields: [{ field: 'note', furigana: false }] },
        ],
      },
      {
        id: 'word-backward',
        entryType: 'word',
        label: { en: 'Word backward' },
        exerciseVariant: '1',
        stages: [
          { kind: 'question', fields: [{ field: 'translation', furigana: false }] },
          { kind: 'answer', fields: [{ field: 'term', furigana: true }] },
        ],
      },
      {
        id: 'symbol-read',
        entryType: 'symbol',
        label: { en: 'Symbol' },
        exerciseVariant: '1',
        stages: [
          { kind: 'question', fields: [{ field: 'glyph', furigana: false }] },
          { kind: 'answer', fields: [{ field: 'glyph', furigana: false }] },
        ],
      },
    ],
    systemCategories: [
      {
        id: '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01',
        group: { en: 'Level', de: 'Niveau' },
        name: { en: 'A1' },
      },
      { id: '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f02', group: null, name: { en: 'Basics' } },
    ],
  };
}
