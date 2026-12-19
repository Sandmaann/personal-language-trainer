import { describe, expect, it } from 'vitest';
import {
  cardTypesForEntryType,
  findEntryType,
  isCreatedByDefault,
  languageModuleSchema,
  requestedEntryType,
  type LanguageModule,
  type ModuleLabel,
} from './language-module';
import { at } from './testing/at';
import { createTestLanguageModule } from './testing/language-module';

function issuesOf(module: unknown): { message: string; path: PropertyKey[] }[] {
  const result = languageModuleSchema.safeParse(module);
  return result.success ? [] : result.error.issues.map(({ message, path }) => ({ message, path }));
}

function withChange(change: (module: LanguageModule) => void): LanguageModule {
  const module = createTestLanguageModule();
  change(module);
  return module;
}

describe('languageModuleSchema', () => {
  it('accepts a valid module', () => {
    expect(issuesOf(createTestLanguageModule())).toEqual([]);
  });

  it('requires an English label and accepts a missing German one', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.entryTypes, 0).label = { en: 'Word' };
        }),
      ),
    ).toEqual([]);
    expect(
      languageModuleSchema.safeParse(
        withChange((module) => {
          at(module.entryTypes, 0).label = { de: 'Wort' } as unknown as ModuleLabel;
        }),
      ).success,
    ).toBe(false);
  });

  it.each(['Word', 'word_type', '1word', ''])('rejects the id %j', (id) => {
    expect(
      languageModuleSchema.safeParse(
        withChange((module) => {
          at(module.entryTypes, 0).id = id;
        }),
      ).success,
    ).toBe(false);
  });

  it('accepts ids with digits and hyphens', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.entryTypes, 1).id = 'symbol-2';
          at(module.cardTypes, 2).entryType = 'symbol-2';
        }),
      ),
    ).toEqual([]);
  });

  it('accepts card types that are not created by default if another one is', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.cardTypes, 1).createdByDefault = false;
          at(module.cardTypes, 0).createdByDefault = true;
        }),
      ),
    ).toEqual([]);
  });

  it('rejects an entry type whose card types are all off by default', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.cardTypes, 2).createdByDefault = false;
        }),
      ),
    ).toEqual([
      {
        message: 'Entry type "symbol" needs a card type created by default',
        path: ['entryTypes', 1],
      },
    ]);
  });

  it('rejects an entry type without card types', () => {
    expect(
      issuesOf(
        withChange((module) => {
          module.cardTypes = module.cardTypes.filter((type) => type.entryType !== 'symbol');
        }),
      ),
    ).toEqual([
      {
        message: 'Entry type "symbol" needs a card type created by default',
        path: ['entryTypes', 1],
      },
    ]);
  });

  it('rejects a card type for an unknown entry type', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.cardTypes, 0).entryType = 'missing';
        }),
      ),
    ).toEqual([{ message: 'Unknown entry type "missing"', path: ['cardTypes', 0, 'entryType'] }]);
  });

  it('rejects a stage that shows a field of another entry type', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(at(module.cardTypes, 2).stages, 1).fields = [
            { field: 'glyph', furigana: false },
            { field: 'term', furigana: false },
          ];
        }),
      ),
    ).toEqual([
      {
        message: 'Unknown field "term" in entry type "symbol"',
        path: ['cardTypes', 2, 'stages', 1, 'fields', 1],
      },
    ]);
  });

  it('rejects furigana for a field without furigana', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(at(module.cardTypes, 0).stages, 2).fields = [{ field: 'translation', furigana: true }];
        }),
      ),
    ).toEqual([
      {
        message: 'Field "translation" has no furigana',
        path: ['cardTypes', 0, 'stages', 2, 'fields', 0],
      },
    ]);
  });

  it('rejects furigana on a field in the source language', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(at(module.entryTypes, 0).fields, 0).language = 'source';
        }),
      ),
    ).toEqual([
      {
        message: 'Field "term" has furigana but is not in the target language',
        path: ['entryTypes', 0, 'fields', 0],
      },
    ]);
  });

  it('rejects a field without a language', () => {
    const module: unknown = JSON.parse(JSON.stringify(createTestLanguageModule()));
    delete (module as { entryTypes: { fields: { language?: string }[] }[] }).entryTypes[0]
      ?.fields[1]?.language;

    expect(issuesOf(module).map((issue) => issue.path)).toEqual([
      ['entryTypes', 0, 'fields', 1, 'language'],
    ]);
  });

  it('rejects an extra stage without a label and accepts help and answer without one', () => {
    expect(
      issuesOf(
        withChange((module) => {
          delete at(at(module.cardTypes, 0).stages, 3).label;
          delete at(at(module.cardTypes, 0).stages, 1).label;
        }),
      ),
    ).toEqual([
      { message: 'An extra stage needs a label', path: ['cardTypes', 0, 'stages', 3, 'label'] },
    ]);
  });

  it.each([
    ['question', 0],
    ['answer', 2],
  ] as const)('rejects a %s that shows only optional fields', (kind, stageIndex) => {
    expect(
      issuesOf(
        withChange((module) => {
          at(at(module.cardTypes, 0).stages, stageIndex).fields = [
            { field: 'note', furigana: false },
          ];
        }),
      ),
    ).toEqual([
      {
        message: `The ${kind} must show a required field`,
        path: ['cardTypes', 0, 'stages', stageIndex],
      },
    ]);
  });

  it('accepts help and extra stages with only optional fields', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(at(module.cardTypes, 0).stages, 1).fields = [{ field: 'note', furigana: false }];
        }),
      ),
    ).toEqual([]);
  });

  it.each([
    ['answer first', ['answer', 'question']],
    ['no answer', ['question', 'help']],
    ['help after the answer', ['question', 'answer', 'help']],
    ['two questions', ['question', 'question', 'answer']],
    ['two answers', ['question', 'answer', 'answer']],
    ['extra before the answer', ['question', 'extra', 'answer']],
  ] as const)('rejects stages with %s', (_, kinds) => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.cardTypes, 0).stages = kinds.map((kind) => ({
            kind,
            label: { en: kind },
            fields: [{ field: 'term', furigana: false }],
          }));
        }),
      ),
    ).toEqual([
      {
        message: 'Stages must be question, help*, answer, extra*',
        path: ['cardTypes', 0, 'stages'],
      },
    ]);
  });

  it.each([
    ['question, answer', ['question', 'answer']],
    ['several help and extra stages', ['question', 'help', 'help', 'answer', 'extra', 'extra']],
  ] as const)('accepts stages %s', (_, kinds) => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.cardTypes, 0).stages = kinds.map((kind) => ({
            kind,
            label: { en: kind },
            fields: [{ field: 'term', furigana: false }],
          }));
        }),
      ),
    ).toEqual([]);
  });

  it('rejects duplicate ids', () => {
    expect(
      issuesOf(
        withChange((module) => {
          at(module.entryTypes, 1).id = 'word';
          at(module.cardTypes, 1).id = 'word-forward';
          at(module.systemCategories, 1).id = at(module.systemCategories, 0).id;
          at(at(module.entryTypes, 0).fields, 1).id = 'term';
        }),
      ).map(({ message, path }) => ({ message, path })),
    ).toEqual(
      expect.arrayContaining([
        { message: 'Duplicate id "word"', path: ['entryTypes'] },
        { message: 'Duplicate id "word-forward"', path: ['cardTypes'] },
        {
          message: `Duplicate id "${at(createTestLanguageModule().systemCategories, 0).id}"`,
          path: ['systemCategories'],
        },
        { message: 'Duplicate id "term"', path: ['entryTypes', 0, 'fields'] },
      ]),
    );
  });

  it('rejects an unknown format version and a module without entry or card types', () => {
    expect(
      languageModuleSchema.safeParse({ ...createTestLanguageModule(), formatVersion: 2 }).success,
    ).toBe(false);
    expect(
      languageModuleSchema.safeParse({ ...createTestLanguageModule(), entryTypes: [] }).success,
    ).toBe(false);
    expect(
      languageModuleSchema.safeParse({ ...createTestLanguageModule(), cardTypes: [] }).success,
    ).toBe(false);
  });
});

describe('module lookups', () => {
  const module = createTestLanguageModule();

  it('finds an entry type by id', () => {
    expect(findEntryType(module, 'symbol')?.label.en).toBe('Symbol');
    expect(findEntryType(module, 'missing')).toBeUndefined();
  });

  it('accepts a requested entry type only if it is a valid id of the module', () => {
    expect(requestedEntryType(module, 'symbol')?.id).toBe('symbol');
    expect(requestedEntryType(module, 'missing')).toBeUndefined();
    expect(requestedEntryType(module, 'Symbol')).toBeUndefined();
    expect(requestedEntryType(module, null)).toBeUndefined();
  });

  it('lists the card types of an entry type in module order', () => {
    expect(cardTypesForEntryType(module, 'word').map((type) => type.id)).toEqual([
      'word-forward',
      'word-backward',
    ]);
    expect(cardTypesForEntryType(module, 'symbol').map((type) => type.id)).toEqual(['symbol-read']);
    expect(cardTypesForEntryType(module, 'missing')).toEqual([]);
  });

  it('creates a card type by default unless the module says otherwise', () => {
    expect(isCreatedByDefault({})).toBe(true);
    expect(isCreatedByDefault({ createdByDefault: true })).toBe(true);
    expect(isCreatedByDefault({ createdByDefault: false })).toBe(false);
  });
});
