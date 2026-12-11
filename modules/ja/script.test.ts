import { describe, expect, it } from 'vitest';
import { containsJapanese } from './script';

describe('containsJapanese', () => {
  it.each(['料理', 'ひらがな', 'カタカナ', 'ｶﾀｶﾅ', 'JLPT 文法', 'Thema: 病院'])(
    'finds Japanese in %j',
    (text) => {
      expect(containsJapanese(text)).toBe(true);
    },
  );

  it.each(['Doctor', 'Lektion 12', 'Größe', '', '。、'])('finds none in %j', (text) => {
    expect(containsJapanese(text)).toBe(false);
  });
});
