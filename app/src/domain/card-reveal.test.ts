import { describe, expect, it } from 'vitest';
import {
  canRevealFurigana,
  canRevealHelp,
  flip,
  helpStagesUsed,
  INITIAL_REVEAL_STATE,
  nextExtraIndex,
  planReveal,
  revealExtra,
  revealFurigana,
  revealHelp,
  revealNextExtra,
  visibleFields,
  type RevealPlan,
  type RevealState,
} from './card-reveal';
import type { CardType, EntryType } from './language-module';
import { at } from './testing/at';
import { createTestLanguageModule } from './testing/language-module';

/** Test notation: a reading is written in braces, e.g. `ab{x}`. */
const hasReading = (text: string) => text.includes('{');

const module = createTestLanguageModule();
const wordType = at(module.entryTypes, 0);
const wordForward = at(module.cardTypes, 0);
const wordBackward = at(module.cardTypes, 1);

const fullWord = { term: 'ab{x}', translation: 'one', note: 'a note' };

/** A card type with two help and two extra stages, built from the test module's word fields. */
const richCardType: CardType = {
  id: 'word-rich',
  entryType: 'word',
  label: { en: 'Rich' },
  exerciseVariant: '1',
  stages: [
    { kind: 'question', fields: [{ field: 'term', furigana: false }] },
    { kind: 'help', label: { en: 'Note' }, fields: [{ field: 'note', furigana: false }] },
    { kind: 'help', label: { en: 'Reading' }, fields: [{ field: 'term', furigana: true }] },
    { kind: 'answer', fields: [{ field: 'translation', furigana: false }] },
    { kind: 'extra', label: { en: 'First' }, fields: [{ field: 'note', furigana: false }] },
    { kind: 'extra', label: { en: 'Second' }, fields: [{ field: 'term', furigana: true }] },
  ],
};

function apply(plan: RevealPlan, ...steps: ((state: RevealState) => RevealState)[]): RevealState {
  return steps.reduce((state, step) => step(state), INITIAL_REVEAL_STATE);
}

const help = (plan: RevealPlan) => (state: RevealState) => revealHelp(plan, state);

describe('planReveal', () => {
  it('keeps the stages of the card type in order', () => {
    const plan = planReveal(wordForward, wordType, fullWord, hasReading);

    expect(plan.question).toBe(at(wordForward.stages, 0));
    expect(plan.help).toEqual([at(wordForward.stages, 1)]);
    expect(plan.answer).toBe(at(wordForward.stages, 2));
    expect(plan.extras).toEqual([at(wordForward.stages, 3)]);
  });

  it('skips a furigana stage when the text has no reading', () => {
    expect(planReveal(wordForward, wordType, { ...fullWord, term: 'ab' }, hasReading).help).toEqual(
      [],
    );
  });

  it('skips help and extra stages whose fields are empty or blank', () => {
    const plan = planReveal(
      richCardType,
      wordType,
      { term: 'ab', translation: 'one', note: '  ' },
      hasReading,
    );

    expect(plan.help).toEqual([]);
    expect(plan.extras).toEqual([]);
  });

  it('skips a missing optional field', () => {
    expect(
      planReveal(wordForward, wordType, { term: 'ab{x}', translation: 'one' }, hasReading).extras,
    ).toEqual([]);
  });

  it('skips an extra that only repeats what the flipped card already shows', () => {
    const plan = planReveal(richCardType, wordType, fullWord, hasReading);

    // Both extras repeat help stages, which are visible once the card is flipped.
    expect(plan.help.map((stage) => stage.label?.en)).toEqual(['Note', 'Reading']);
    expect(plan.extras).toEqual([]);
  });

  it('skips an extra that only adds furigana, because flipping shows all readings', () => {
    const withoutReadingHelp: CardType = {
      ...richCardType,
      stages: richCardType.stages.filter((stage) => stage.label?.en !== 'Reading'),
    };
    const plan = planReveal(
      withoutReadingHelp,
      wordType,
      { term: 'ab{x}', translation: 'one' },
      hasReading,
    );

    expect(plan.extras).toEqual([]);
  });

  it('skips an extra that repeats the answer', () => {
    const repeatsAnswer: CardType = {
      ...wordBackward,
      stages: [
        ...wordBackward.stages,
        { kind: 'extra', label: { en: 'Again' }, fields: [{ field: 'term', furigana: true }] },
      ],
    };

    expect(planReveal(repeatsAnswer, wordType, fullWord, hasReading).extras).toEqual([]);
  });

  it('keeps a stage when one of its fields adds something and another is empty', () => {
    const mixed: CardType = {
      ...wordBackward,
      stages: [
        ...wordBackward.stages,
        {
          kind: 'extra',
          label: { en: 'Mixed' },
          fields: [
            { field: 'note', furigana: false },
            { field: 'translation', furigana: false },
          ],
        },
      ],
    };

    expect(planReveal(mixed, wordType, { ...fullWord, note: '' }, hasReading).extras).toEqual([]);
    expect(planReveal(mixed, wordType, fullWord, hasReading).extras).toHaveLength(1);
  });

  it('fails for a card type without question or answer', () => {
    const broken: CardType = { ...wordForward, stages: wordForward.stages.slice(0, 2) };

    expect(() => planReveal(broken, wordType, fullWord, hasReading)).toThrow(
      /question and an answer/,
    );
  });
});

describe('revealing a card', () => {
  const plan = planReveal(richCardType, wordType, { ...fullWord, note: 'a note' }, hasReading);

  it('shows only the question at first', () => {
    expect(visibleFields(plan, INITIAL_REVEAL_STATE)).toEqual([{ field: 'term', furigana: false }]);
    expect(helpStagesUsed(INITIAL_REVEAL_STATE)).toBe(0);
  });

  it('reveals help stages one at a time', () => {
    const once = apply(plan, help(plan));
    expect(visibleFields(plan, once)).toEqual([
      { field: 'term', furigana: false },
      { field: 'note', furigana: false },
    ]);

    const twice = apply(plan, help(plan), help(plan));
    expect(visibleFields(plan, twice)).toEqual([
      { field: 'term', furigana: true },
      { field: 'note', furigana: false },
    ]);
    expect(helpStagesUsed(twice)).toBe(2);
  });

  it('stops at the last help stage', () => {
    const state = apply(plan, help(plan), help(plan));

    expect(canRevealHelp(plan, state)).toBe(false);
    expect(revealHelp(plan, state)).toBe(state);
  });

  it('jumps to the answer on flip and shows all help stages, counting only those used', () => {
    const state = apply(plan, help(plan), flip);

    expect(visibleFields(plan, state)).toEqual([
      { field: 'term', furigana: true },
      { field: 'note', furigana: false },
      { field: 'translation', furigana: false },
    ]);
    expect(helpStagesUsed(state)).toBe(1);
  });

  it('counts no help when flipped right away', () => {
    expect(helpStagesUsed(apply(plan, flip))).toBe(0);
  });

  it('allows no help after flipping and ignores a second flip', () => {
    const flipped = apply(plan, flip);

    expect(canRevealHelp(plan, flipped)).toBe(false);
    expect(revealHelp(plan, flipped)).toBe(flipped);
    expect(flip(flipped)).toBe(flipped);
  });

  it('allows help when the card has a help stage left', () => {
    expect(canRevealHelp(plan, INITIAL_REVEAL_STATE)).toBe(true);
    expect(
      canRevealHelp(planReveal(wordBackward, wordType, fullWord, hasReading), INITIAL_REVEAL_STATE),
    ).toBe(false);
  });
});

describe('visibleFields', () => {
  it('keeps furigana off when a later stage shows the same field without them', () => {
    const repeats: CardType = {
      ...wordForward,
      stages: [
        { kind: 'question', fields: [{ field: 'term', furigana: false }] },
        {
          kind: 'help',
          fields: [
            { field: 'term', furigana: false },
            { field: 'note', furigana: false },
          ],
        },
        { kind: 'answer', fields: [{ field: 'translation', furigana: false }] },
      ],
    };
    const plan = planReveal(repeats, wordType, fullWord, hasReading);

    expect(visibleFields(plan, revealHelp(plan, INITIAL_REVEAL_STATE))).toEqual([
      { field: 'term', furigana: false },
      { field: 'note', furigana: false },
    ]);
  });
});

describe('extras', () => {
  const entryType: EntryType = {
    ...wordType,
    fields: [
      ...wordType.fields,
      { id: 'usage', label: { en: 'Usage' }, required: false, language: 'source', furigana: false },
    ],
  };
  const extrasCardType: CardType = {
    ...wordForward,
    stages: [
      { kind: 'question', fields: [{ field: 'term', furigana: false }] },
      { kind: 'answer', fields: [{ field: 'translation', furigana: false }] },
      { kind: 'extra', label: { en: 'First' }, fields: [{ field: 'note', furigana: false }] },
      { kind: 'extra', label: { en: 'Second' }, fields: [{ field: 'usage', furigana: false }] },
    ],
  };
  const plan = planReveal(extrasCardType, entryType, { ...fullWord, usage: 'often' }, hasReading);

  it('are available only after flipping', () => {
    expect(plan.extras.map((stage) => stage.label?.en)).toEqual(['First', 'Second']);
    expect(revealExtra(plan, INITIAL_REVEAL_STATE, 0)).toBe(INITIAL_REVEAL_STATE);
  });

  it('can be revealed individually and in any order', () => {
    const state = apply(plan, flip, (current) => revealExtra(plan, current, 1));

    expect(visibleFields(plan, state)).toEqual([
      { field: 'term', furigana: true },
      { field: 'translation', furigana: false },
      { field: 'usage', furigana: false },
    ]);
    expect(nextExtraIndex(plan, state)).toBe(0);

    const both = revealExtra(plan, state, 0);
    expect(both.extrasRevealed).toEqual([1, 0]);
    expect(visibleFields(plan, both)).toEqual([
      { field: 'term', furigana: true },
      { field: 'translation', furigana: false },
      // Shown in module order, whatever order they were revealed in.
      { field: 'note', furigana: false },
      { field: 'usage', furigana: false },
    ]);
  });

  it('ignore an unknown or already revealed extra', () => {
    const state = apply(plan, flip, (current) => revealExtra(plan, current, 0));

    expect(revealExtra(plan, state, 0)).toBe(state);
    expect(revealExtra(plan, state, 2)).toBe(state);
    expect(revealExtra(plan, state, -1)).toBe(state);
  });

  it('are revealed in order by "next extra" until none is left', () => {
    const first = apply(plan, flip, (current) => revealNextExtra(plan, current));
    expect(first.extrasRevealed).toEqual([0]);

    const second = revealNextExtra(plan, first);
    expect(second.extrasRevealed).toEqual([0, 1]);
    expect(nextExtraIndex(plan, second)).toBeUndefined();
    expect(revealNextExtra(plan, second)).toBe(second);
  });

  it('do not count as help', () => {
    const state = apply(plan, flip, (current) => revealNextExtra(plan, current));

    expect(helpStagesUsed(state)).toBe(0);
  });
});

describe('furigana on request', () => {
  const plan = planReveal(wordBackward, wordType, fullWord, hasReading);
  const recognition: CardType = {
    ...wordForward,
    stages: wordForward.stages.filter((stage) => stage.kind !== 'help'),
  };
  const recognitionPlan = planReveal(recognition, wordType, fullWord, hasReading);

  it('is offered while a visible field has hidden readings', () => {
    expect(recognitionPlan.readingFields).toEqual(['term']);
    expect(canRevealFurigana(recognitionPlan, INITIAL_REVEAL_STATE)).toBe(true);
    expect(visibleFields(recognitionPlan, INITIAL_REVEAL_STATE)).toEqual([
      { field: 'term', furigana: false },
    ]);
  });

  it('shows the readings and counts as one help stage', () => {
    const state = revealFurigana(recognitionPlan, INITIAL_REVEAL_STATE);

    expect(visibleFields(recognitionPlan, state)).toEqual([{ field: 'term', furigana: true }]);
    expect(helpStagesUsed(state)).toBe(1);
    expect(canRevealFurigana(recognitionPlan, state)).toBe(false);
    expect(revealFurigana(recognitionPlan, state)).toBe(state);
  });

  it('adds to the help stages used', () => {
    const rich = planReveal(richCardType, wordType, fullWord, hasReading);
    const state = revealFurigana(rich, revealHelp(rich, INITIAL_REVEAL_STATE));

    expect(helpStagesUsed(state)).toBe(2);
  });

  it('is not offered when the visible text has no readings or the field cannot have them', () => {
    expect(canRevealFurigana(plan, INITIAL_REVEAL_STATE)).toBe(false);
    const noReading = planReveal(recognition, wordType, { ...fullWord, term: 'ab' }, hasReading);
    expect(noReading.readingFields).toEqual([]);
    expect(canRevealFurigana(noReading, INITIAL_REVEAL_STATE)).toBe(false);
  });

  it('is not offered after flipping, which shows all readings for free', () => {
    const flipped = flip(INITIAL_REVEAL_STATE);

    expect(canRevealFurigana(recognitionPlan, flipped)).toBe(false);
    expect(revealFurigana(recognitionPlan, flipped)).toBe(flipped);
    expect(visibleFields(recognitionPlan, flipped)).toEqual([
      { field: 'term', furigana: true },
      { field: 'translation', furigana: false },
    ]);
    expect(helpStagesUsed(flipped)).toBe(0);
  });
});
