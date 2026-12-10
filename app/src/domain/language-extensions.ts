/**
 * Text with readings above parts of it (ruby), e.g. furigana. Neutral: the language module
 * decides how its notation maps to segments (ADR 0008).
 */
export type RubySegment =
  { kind: 'text'; text: string } | { kind: 'ruby'; base: string; reading: string };

/**
 * Code a language module may add to its JSON (ADR 0008). Every member is optional; the core
 * has a neutral fallback for each, so a module without special rules is JSON only.
 */
export interface LanguageExtensions {
  /** Splits text in the module's notation into ruby segments; must never throw. */
  parseRubyText?: (text: string) => RubySegment[];
  /** Whether text is written in the module's script, e.g. to mark it with the module's `lang`. */
  isTargetScript?: (text: string) => boolean;
}

/** Fallback for `parseRubyText`: the whole text, without readings. */
export function plainRubyText(text: string): RubySegment[] {
  return text === '' ? [] : [{ kind: 'text', text }];
}

export function rubyTextParser(extensions: LanguageExtensions): (text: string) => RubySegment[] {
  return extensions.parseRubyText ?? plainRubyText;
}

/** Whether the text carries readings at all, e.g. to skip a furigana stage that would add nothing. */
export function hasRubyReading(parse: (text: string) => RubySegment[]): (text: string) => boolean {
  return (text) => parse(text).some((segment) => segment.kind === 'ruby');
}

/** The module's script check; without one, no text counts as the target language. */
export function targetScriptDetector(extensions: LanguageExtensions): (text: string) => boolean {
  return extensions.isTargetScript ?? (() => false);
}
