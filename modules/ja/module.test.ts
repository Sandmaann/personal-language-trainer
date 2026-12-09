import { describe, expect, it } from 'vitest';
import {
  cardTypesForEntryType,
  languageModuleSchema,
  type CardType,
} from '../../app/src/domain/language-module';
import json from './module.json';

const module = languageModuleSchema.parse(json);

/** Stages as `kind:field` (furigana marked with `+`), for comparing with the issue. */
function stagesOf(cardType: CardType | undefined): string[] {
  return (cardType?.stages ?? []).map(
    (stage) =>
      `${stage.kind}:${stage.fields.map((shown) => `${shown.field}${shown.furigana ? '+' : ''}`).join(',')}`,
  );
}

function cardType(id: string): CardType | undefined {
  return module.cardTypes.find((type) => type.id === id);
}

describe('Japanese language module', () => {
  it('is a valid module for Japanese', () => {
    expect(languageModuleSchema.safeParse(json).success).toBe(true);
    expect(module.language).toBe('ja');
  });

  it('defines vocabulary, sentence and kanji with their fields', () => {
    expect(
      module.entryTypes.map((type) => ({
        id: type.id,
        required: type.fields.filter((field) => field.required).map((field) => field.id),
        optional: type.fields.filter((field) => !field.required).map((field) => field.id),
      })),
    ).toEqual([
      {
        id: 'vocabulary',
        required: ['word', 'meaning'],
        optional: ['hint-recognition', 'hint-production', 'notes', 'example'],
      },
      { id: 'sentence', required: ['sentence', 'translation'], optional: ['hint', 'explanation'] },
      {
        id: 'kanji',
        required: ['character', 'meaning'],
        optional: ['hint', 'on-readings', 'kun-readings', 'example-words'],
      },
    ]);
  });

  it('creates two cards for vocabulary and one each for sentences and kanji', () => {
    expect(cardTypesForEntryType(module, 'vocabulary').map((type) => type.id)).toEqual([
      'vocabulary-recognition',
      'vocabulary-production',
    ]);
    expect(cardTypesForEntryType(module, 'sentence').map((type) => type.id)).toEqual([
      'sentence-recognition',
    ]);
    expect(cardTypesForEntryType(module, 'kanji').map((type) => type.id)).toEqual(['kanji']);
  });

  it('reveals vocabulary JP→DE as word → (hint) → meaning → extras', () => {
    expect(stagesOf(cardType('vocabulary-recognition'))).toEqual([
      'question:word',
      'help:hint-recognition',
      'answer:meaning',
      'extra:notes,example+',
    ]);
  });

  it('reveals vocabulary DE→JP as meaning → (hint) → word with furigana → extras', () => {
    expect(stagesOf(cardType('vocabulary-production'))).toEqual([
      'question:meaning',
      'help:hint-production',
      'answer:word+',
      'extra:notes,example+',
    ]);
  });

  it('reveals sentences as sentence → (hint) → translation → explanation', () => {
    expect(stagesOf(cardType('sentence-recognition'))).toEqual([
      'question:sentence',
      'help:hint',
      'answer:translation',
      'extra:explanation',
    ]);
  });

  it('reveals kanji as character → (hint) → meaning → on/kun readings → example words', () => {
    expect(stagesOf(cardType('kanji'))).toEqual([
      'question:character',
      'help:hint',
      'answer:meaning',
      'extra:on-readings,kun-readings',
      'extra:example-words+',
    ]);
  });

  it('uses the free flashcard variant for every card type', () => {
    expect(new Set(module.cardTypes.map((type) => type.exerciseVariant))).toEqual(new Set(['1']));
  });

  it('provides the levels N5 to N1 and twelve parts of speech as system categories', () => {
    const byGroup = (group: string) =>
      module.systemCategories
        .filter((category) => category.group?.en === group)
        .map((category) => category.name.en);

    expect(byGroup('Level')).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    expect(byGroup('Part of speech')).toEqual([
      'Noun',
      'Godan verb',
      'Ichidan verb',
      'Irregular verb',
      'i-adjective',
      'na-adjective',
      'Adverb',
      'Particle',
      'Pronoun',
      'Conjunction',
      'Counter',
      'Expression',
    ]);
    expect(module.systemCategories).toHaveLength(17);
  });

  it('marks Japanese fields and hints as target language and the rest as source language', () => {
    expect(
      module.entryTypes.flatMap((type) =>
        type.fields.filter((field) => field.language === 'target').map((field) => field.id),
      ),
    ).toEqual([
      'word',
      'hint-recognition',
      'hint-production',
      'example',
      'sentence',
      'hint',
      'character',
      'hint',
      'on-readings',
      'kun-readings',
      'example-words',
    ]);
  });

  it('names the button of every help and extra stage', () => {
    const named = module.cardTypes.flatMap((type) =>
      type.stages
        .filter((stage) => stage.kind === 'help' || stage.kind === 'extra')
        .map((stage) => `${type.id}:${stage.label?.en ?? ''}`),
    );
    expect(named).toEqual([
      'vocabulary-recognition:Hint',
      'vocabulary-recognition:Notes & example',
      'vocabulary-production:Hint',
      'vocabulary-production:Notes & example',
      'sentence-recognition:Hint',
      'sentence-recognition:Explanation',
      'kanji:Hint',
      'kanji:Readings',
      'kanji:Example words',
    ]);
  });

  it('gives every card type a free hint as its help (SPEC §8)', () => {
    for (const type of module.cardTypes) {
      const help = type.stages.filter((stage) => stage.kind === 'help');
      expect(help.map((stage) => stage.fields.map((shown) => shown.field))).toEqual([
        [expect.stringMatching(/^hint/)],
      ]);
    }
  });

  it('labels everything in German and English', () => {
    const labels = [
      ...module.entryTypes.flatMap((type) => [type.label, ...type.fields.map((f) => f.label)]),
      ...module.cardTypes.map((type) => type.label),
      ...module.cardTypes.flatMap((type) => type.stages.flatMap((stage) => stage.label ?? [])),
      ...module.systemCategories.flatMap((category) =>
        category.group ? [category.group, category.name] : [category.name],
      ),
    ];
    expect(labels.filter((label) => !label.de)).toEqual([]);
  });
});
