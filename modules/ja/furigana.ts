/*
 * Furigana parser: the notation 漢字[かんじ] becomes ruby segments (SPEC §7).
 *
 * Ported from jlpt-prep, web/src/lib/furigana/parse.ts (https://github.com/djlauk/jlpt-prep).
 * Copyright (c) 2026 Daniel J. Lauk. MIT License, full text in
 * app/public/licenses/jlpt-prep-MIT.txt.
 *
 * Malformed notation never throws: it is kept as plain text, so a broken entry still shows
 * something readable.
 */
import type { RubySegment } from '../../app/src/domain/language-extensions';

const KANJI = /^[\p{Script=Han}々〆ヶ]$/u;
const READING = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;

export function isKanji(character: string): boolean {
  return KANJI.test(character);
}

export function parseFurigana(input: string): RubySegment[] {
  // Code points, so rare kanji (surrogate pairs) stay whole.
  const characters = Array.from(input);
  const segments: RubySegment[] = [];
  let pending: string[] = [];
  // Index in `pending` where the current kanji run starts, -1 outside a run.
  let runStart = -1;

  const flush = (upTo = pending.length) => {
    if (upTo > 0) pushText(segments, pending.slice(0, upTo).join(''));
    pending = pending.slice(upTo);
  };
  const append = (character: string, kanji: boolean) => {
    if (kanji) {
      if (runStart < 0) runStart = pending.length;
    } else {
      runStart = -1;
    }
    pending.push(character);
  };

  for (let index = 0; index < characters.length; index++) {
    const character = characters[index] as string;
    const next = characters[index + 1];
    if (character === '\\' && (next === '[' || next === ']')) {
      append(next, false);
      index++;
      continue;
    }
    if (character === '[' && runStart >= 0) {
      const close = characters.indexOf(']', index + 1);
      const reading = close < 0 ? '' : characters.slice(index + 1, close).join('');
      if (close >= 0 && READING.test(reading)) {
        const base = pending.slice(runStart).join('');
        flush(runStart);
        pending = [];
        segments.push({ kind: 'ruby', base, reading });
        runStart = -1;
        index = close;
        continue;
      }
    }
    append(character, isKanji(character));
  }
  flush();
  return segments;
}

function pushText(segments: RubySegment[], text: string): void {
  const last = segments.at(-1);
  if (last?.kind === 'text') last.text += text;
  else segments.push({ kind: 'text', text });
}
