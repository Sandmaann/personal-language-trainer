import { describe, expect, it } from 'vitest';
import {
  actionForKey,
  DEFAULT_KEY_BINDINGS,
  KEY_ACTIONS,
  keyBindingOverridesSchema,
  keySchema,
  normalizeKey,
  resolveKeyBindings,
} from './key-bindings';

describe('default key bindings', () => {
  it('follow SPEC §12 and give furigana, extras and undo letters', () => {
    expect(DEFAULT_KEY_BINDINGS).toEqual({
      nextStage: ' ',
      flip: 'Enter',
      furigana: 'f',
      extra1: 'e',
      extra2: 'r',
      extra3: 't',
      rateAgain: '1',
      rateHard: '2',
      rateGood: '3',
      rateEasy: '4',
      dontKnow: '0',
      undo: 'z',
    });
  });

  it('bind every action to its own key', () => {
    const keys = KEY_ACTIONS.map((action) => DEFAULT_KEY_BINDINGS[action]);
    expect(new Set(keys).size).toBe(KEY_ACTIONS.length);
    expect(keyBindingOverridesSchema.safeParse({}).success).toBe(true);
  });
});

describe('keySchema', () => {
  it.each(['a', '5', ' ', 'Enter', 'Backspace', 'Escape', 'Tab', 'ß', 'あ'])(
    'accepts %j',
    (key) => {
      expect(keySchema.safeParse(key).success).toBe(true);
    },
  );

  it.each(['', 'ab', 'Shift', 'E'])('rejects %j', (key) => {
    expect(keySchema.safeParse(key).success).toBe(false);
  });
});

describe('keyBindingOverridesSchema', () => {
  it('accepts a change that keeps every key unique', () => {
    expect(keyBindingOverridesSchema.parse({ extra1: 'n', flip: 'g' })).toEqual({
      extra1: 'n',
      flip: 'g',
    });
  });

  it('rejects a key already used by a default binding', () => {
    const result = keyBindingOverridesSchema.safeParse({ extra1: '3' });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map(({ message, path }) => ({ message, path }))).toEqual([
      { message: '"rateGood" and "extra1" use the same key', path: ['rateGood'] },
    ]);
  });

  it('accepts swapping two keys', () => {
    expect(keyBindingOverridesSchema.safeParse({ extra1: 'r', extra2: 'e' }).success).toBe(true);
  });

  it('rejects unknown actions and invalid keys', () => {
    expect(keyBindingOverridesSchema.safeParse({ jump: 'j' }).success).toBe(false);
    expect(keyBindingOverridesSchema.safeParse({ flip: 'Shift' }).success).toBe(false);
  });
});

describe('resolveKeyBindings', () => {
  it('uses the defaults without overrides', () => {
    expect(resolveKeyBindings(undefined)).toEqual(DEFAULT_KEY_BINDINGS);
  });

  it('replaces only the overridden actions', () => {
    expect(resolveKeyBindings({ extra1: 'n' })).toEqual({ ...DEFAULT_KEY_BINDINGS, extra1: 'n' });
  });
});

describe('actionForKey', () => {
  it('finds the action of a key', () => {
    expect(actionForKey(DEFAULT_KEY_BINDINGS, ' ')).toBe('nextStage');
    expect(actionForKey(DEFAULT_KEY_BINDINGS, 'Enter')).toBe('flip');
    expect(actionForKey(DEFAULT_KEY_BINDINGS, '0')).toBe('dontKnow');
  });

  it('ignores Shift and Caps Lock for letters', () => {
    expect(actionForKey(DEFAULT_KEY_BINDINGS, 'E')).toBe('extra1');
  });

  it('finds nothing for an unbound key', () => {
    expect(actionForKey(DEFAULT_KEY_BINDINGS, 'x')).toBeUndefined();
  });
});

describe('normalizeKey', () => {
  it('lower-cases single characters and keeps named keys', () => {
    expect(normalizeKey('R')).toBe('r');
    expect(normalizeKey('Enter')).toBe('Enter');
  });
});
