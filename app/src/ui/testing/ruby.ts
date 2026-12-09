import type { RubySegment } from '../../domain/language-extensions';

/**
 * Stand-in for a module parser: `base[reading]` after letters becomes ruby. The UI may not import
 * modules; the real Japanese parser has its own tests in modules/ja.
 */
export function parseBrackets(text: string): RubySegment[] {
  const match = /^(.*?)(\p{L}+)\[(\p{L}+)\](.*)$/u.exec(text);
  if (!match) return text ? [{ kind: 'text', text }] : [];
  const [, before = '', base = '', reading = '', after = ''] = match;
  return [
    ...(before ? [{ kind: 'text' as const, text: before }] : []),
    { kind: 'ruby', base, reading },
    ...parseBrackets(after),
  ];
}
