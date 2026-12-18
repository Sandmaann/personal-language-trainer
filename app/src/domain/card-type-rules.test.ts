import { describe, expect, it } from 'vitest';
import {
  cardTypeChoiceSchema,
  chosenCardTypes,
  defaultCardTypes,
  planCardChanges,
  withCardTypeChoice,
  type CardTypeRuleSources,
} from './card-type-rules';
import { categorySchema } from './category';
import { settingsValuesSchema } from './settings';
import { createTestLanguageModule } from './testing/language-module';

const module = createTestLanguageModule();
const BOTH = ['word-forward', 'word-backward'];
const NONE: CardTypeRuleSources = { settings: {}, categories: [] };

function moduleWithBackwardOff() {
  const changed = createTestLanguageModule();
  changed.cardTypes = changed.cardTypes.map((type) =>
    type.id === 'word-backward' ? { ...type, createdByDefault: false } : type,
  );
  return changed;
}

describe('defaultCardTypes', () => {
  describe('module default', () => {
    it('takes every card type created by default, in module order', () => {
      expect(defaultCardTypes(module, 'word', NONE)).toEqual(BOTH);
      expect(defaultCardTypes(module, 'symbol', NONE)).toEqual(['symbol-read']);
    });

    it('leaves out card types the module does not create by default', () => {
      expect(defaultCardTypes(moduleWithBackwardOff(), 'word', NONE)).toEqual(['word-forward']);
    });

    it('returns nothing for an unknown entry type', () => {
      expect(defaultCardTypes(module, 'missing', NONE)).toEqual([]);
    });
  });

  describe('setting per entry type', () => {
    it('wins over the module default', () => {
      const sources = {
        settings: { cardTypeDefaults: { word: ['word-forward'] } },
        categories: [],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-forward']);
    });

    it('can switch on a card type the module leaves off', () => {
      const sources = { settings: { cardTypeDefaults: { word: BOTH } }, categories: [] };
      expect(defaultCardTypes(moduleWithBackwardOff(), 'word', sources)).toEqual(BOTH);
    });

    it('applies only to its own entry type', () => {
      const sources = {
        settings: { cardTypeDefaults: { word: ['word-forward'] } },
        categories: [],
      };
      expect(defaultCardTypes(module, 'symbol', sources)).toEqual(['symbol-read']);
    });

    it('falls back to the module default when none of its card types exist any more', () => {
      const sources = {
        settings: { cardTypeDefaults: { word: ['word-removed'] } },
        categories: [],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(BOTH);
    });
  });

  describe('category rules', () => {
    const settings = { cardTypeDefaults: { word: BOTH } };

    it('win over the setting', () => {
      const sources = { settings, categories: [{ cardTypes: { word: ['word-forward'] } }] };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-forward']);
    });

    it('can switch on a card type the module leaves off', () => {
      const sources = { settings: {}, categories: [{ cardTypes: { word: ['word-backward'] } }] };
      expect(defaultCardTypes(moduleWithBackwardOff(), 'word', sources)).toEqual(['word-backward']);
    });

    it('win over the module default', () => {
      const sources = { settings: {}, categories: [{ cardTypes: { word: ['word-backward'] } }] };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-backward']);
    });

    it('add up when several categories have different rules', () => {
      const sources = {
        settings: {},
        categories: [
          { cardTypes: { word: ['word-backward'] } },
          { cardTypes: { word: ['word-forward'] } },
        ],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(BOTH);
    });

    it('ignore categories without a rule for this entry type', () => {
      const sources = {
        settings: { cardTypeDefaults: { word: ['word-backward'] } },
        categories: [{}, { cardTypes: { symbol: ['symbol-read'] } }],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-backward']);
    });

    it('fall through to the setting when none of their card types exist any more', () => {
      const sources = {
        settings: { cardTypeDefaults: { word: ['word-backward'] } },
        categories: [{ cardTypes: { word: ['word-removed'] } }],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-backward']);
    });

    it('ignore card types of another entry type', () => {
      const sources = {
        settings: {},
        categories: [{ cardTypes: { word: ['symbol-read', 'word-forward'] } }],
      };
      expect(defaultCardTypes(module, 'word', sources)).toEqual(['word-forward']);
    });
  });
});

describe('chosenCardTypes', () => {
  it('keeps module order and drops duplicates', () => {
    expect(
      chosenCardTypes(module, 'word', ['word-backward', 'word-forward', 'word-backward']),
    ).toEqual(BOTH);
  });

  it('drops IDs that do not belong to the entry type', () => {
    expect(chosenCardTypes(module, 'word', ['symbol-read', 'word-removed'])).toEqual([]);
  });
});

describe('stored rules', () => {
  it('accept a choice per entry type and reject empty or malformed ones', () => {
    expect(cardTypeChoiceSchema.safeParse({ word: ['word-forward'] }).success).toBe(true);
    expect(cardTypeChoiceSchema.safeParse({ word: [] }).success).toBe(false);
    expect(cardTypeChoiceSchema.safeParse({ Word: ['word-forward'] }).success).toBe(false);
    expect(cardTypeChoiceSchema.safeParse({ word: ['Word forward'] }).success).toBe(false);
  });

  it('are optional in settings and on categories', () => {
    const settings = { uiLanguage: 'system', theme: 'system' };
    expect(settingsValuesSchema.safeParse(settings).success).toBe(true);
    expect(
      settingsValuesSchema.safeParse({ ...settings, cardTypeDefaults: { word: ['word-forward'] } })
        .success,
    ).toBe(true);
    expect(categorySchema.shape.cardTypes.safeParse(undefined).success).toBe(true);
    expect(categorySchema.shape.cardTypes.safeParse({ word: ['word-forward'] }).success).toBe(true);
  });
});

describe('planCardChanges', () => {
  const forward = { id: 'a', cardType: 'word-forward' };
  const backward = { id: 'b', cardType: 'word-backward' };
  const suspendedBackward = { ...backward, suspended: true };

  it('changes nothing when the wanted card types are active', () => {
    expect(planCardChanges([forward, backward], BOTH)).toEqual({
      create: [],
      suspend: [],
      resume: [],
    });
  });

  it('creates a card for a direction the entry never had', () => {
    expect(planCardChanges([forward], BOTH)).toEqual({
      create: ['word-backward'],
      suspend: [],
      resume: [],
    });
  });

  it('suspends an active card whose direction was removed', () => {
    expect(planCardChanges([forward, backward], ['word-forward'])).toEqual({
      create: [],
      suspend: [backward],
      resume: [],
    });
  });

  it('resumes a suspended card instead of creating a new one', () => {
    expect(planCardChanges([forward, suspendedBackward], BOTH)).toEqual({
      create: [],
      suspend: [],
      resume: [suspendedBackward],
    });
  });

  it('leaves a suspended card alone while its direction stays removed', () => {
    expect(planCardChanges([forward, suspendedBackward], ['word-forward'])).toEqual({
      create: [],
      suspend: [],
      resume: [],
    });
  });

  it('swaps directions in one go', () => {
    expect(planCardChanges([forward, suspendedBackward], ['word-backward'])).toEqual({
      create: [],
      suspend: [forward],
      resume: [suspendedBackward],
    });
  });
});

describe('withCardTypeChoice', () => {
  it('sets the card types of one entry type and keeps the others', () => {
    expect(withCardTypeChoice({ symbol: ['symbol-read'] }, 'word', ['word-forward'])).toEqual({
      symbol: ['symbol-read'],
      word: ['word-forward'],
    });
    expect(withCardTypeChoice({ word: ['word-forward'] }, 'word', BOTH)).toEqual({ word: BOTH });
  });

  it('removes an entry type and leaves nothing once the choice is empty', () => {
    expect(withCardTypeChoice({ word: BOTH, symbol: ['symbol-read'] }, 'word', undefined)).toEqual({
      symbol: ['symbol-read'],
    });
    expect(withCardTypeChoice({ word: BOTH }, 'word', undefined)).toBeUndefined();
    expect(withCardTypeChoice(undefined, 'word', undefined)).toBeUndefined();
  });
});
