import { z } from 'zod';

/** Actions reachable by keyboard (SPEC §12); every action is also reachable by touch. */
export const KEY_ACTIONS = [
  'nextStage',
  'flip',
  'furigana',
  'extra1',
  'extra2',
  'extra3',
  'rateAgain',
  'rateHard',
  'rateGood',
  'rateEasy',
  'dontKnow',
  'undo',
] as const;
export type KeyAction = (typeof KEY_ACTIONS)[number];

/** Keys with a name in `KeyboardEvent.key`; any other key is a single character. */
const NAMED_KEYS = ['Enter', ' ', 'Backspace', 'Escape', 'Tab'] as const;

/** One code point, e.g. `a`, `5`, `ß`; named keys such as `Enter` are longer. */
function isSingleCharacter(key: string): boolean {
  return /^.$/su.test(key);
}

/** A key as reported by `KeyboardEvent.key`, letters in lower case. */
export const keySchema = z
  .string()
  .refine(
    (key) => (NAMED_KEYS as readonly string[]).includes(key) || isSingleCharacter(key),
    'A key is a single character or a named key',
  )
  .refine((key) => key === normalizeKey(key), 'Letters are stored in lower case');

export type KeyBindings = Readonly<Record<KeyAction, string>>;

/** Defaults from SPEC §12; extras use letters so digits stay reserved for rating. */
export const DEFAULT_KEY_BINDINGS: KeyBindings = {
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
};

/** The learner's changes to the defaults; the merged result must not use a key twice. */
export const keyBindingOverridesSchema = z
  .partialRecord(z.enum(KEY_ACTIONS), keySchema)
  .superRefine((overrides, context) => {
    const merged = resolveKeyBindings(overrides);
    const seen = new Map<string, KeyAction>();
    for (const action of KEY_ACTIONS) {
      const key = merged[action];
      const other = seen.get(key);
      if (other) {
        context.addIssue({
          code: 'custom',
          message: `"${action}" and "${other}" use the same key`,
          path: [action],
        });
      }
      seen.set(key, action);
    }
  });
export type KeyBindingOverrides = z.infer<typeof keyBindingOverridesSchema>;

export function resolveKeyBindings(overrides: KeyBindingOverrides | undefined): KeyBindings {
  return { ...DEFAULT_KEY_BINDINGS, ...overrides };
}

/** Lower-cases single letters, so Shift or Caps Lock do not change the action. */
export function normalizeKey(key: string): string {
  return isSingleCharacter(key) ? key.toLowerCase() : key;
}

export function actionForKey(bindings: KeyBindings, key: string): KeyAction | undefined {
  const normalized = normalizeKey(key);
  return KEY_ACTIONS.find((action) => bindings[action] === normalized);
}
