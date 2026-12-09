import { describe, expect, it } from 'vitest';
import { plainRubyText, rubyTextParser, type RubySegment } from './language-extensions';

describe('rubyTextParser', () => {
  it('uses the module parser when there is one', () => {
    const parse = (text: string): RubySegment[] => [{ kind: 'ruby', base: text, reading: 'r' }];
    expect(rubyTextParser({ parseRubyText: parse })('a')).toEqual([
      { kind: 'ruby', base: 'a', reading: 'r' },
    ]);
  });

  it('falls back to plain text without readings', () => {
    expect(rubyTextParser({})('a[b]')).toEqual([{ kind: 'text', text: 'a[b]' }]);
  });
});

describe('plainRubyText', () => {
  it('returns no segment for empty text', () => {
    expect(plainRubyText('')).toEqual([]);
  });

  it('returns the text as one segment', () => {
    expect(plainRubyText(' Wasser ')).toEqual([{ kind: 'text', text: ' Wasser ' }]);
  });
});
