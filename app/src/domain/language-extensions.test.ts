import { describe, expect, it } from 'vitest';
import {
  hasRubyReading,
  plainRubyText,
  rubyTextParser,
  targetScriptDetector,
  type RubySegment,
} from './language-extensions';

describe('targetScriptDetector', () => {
  it('uses the module check when there is one', () => {
    expect(targetScriptDetector({ isTargetScript: (text) => text === 'x' })('x')).toBe(true);
  });

  it('treats no text as the target language without one', () => {
    expect(targetScriptDetector({})('料理')).toBe(false);
  });
});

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

describe('hasRubyReading', () => {
  it('tells whether the parsed text has at least one reading', () => {
    const parse = (text: string): RubySegment[] =>
      text === 'with'
        ? [
            { kind: 'text', text: 'a' },
            { kind: 'ruby', base: 'b', reading: 'r' },
          ]
        : [{ kind: 'text', text }];

    expect(hasRubyReading(parse)('with')).toBe(true);
    expect(hasRubyReading(parse)('without')).toBe(false);
  });

  it('finds no reading with the plain-text fallback', () => {
    expect(hasRubyReading(plainRubyText)('anything')).toBe(false);
  });
});
