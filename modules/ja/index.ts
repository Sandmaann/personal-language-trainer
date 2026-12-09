import type { LanguageExtensions } from '../../app/src/domain/language-extensions';
import { parseFurigana } from './furigana';
import config from './module.json';

/** The Japanese module: its configuration (ADR 0007) and code extensions (ADR 0008). */
export const japaneseModule = {
  config,
  extensions: { parseRubyText: parseFurigana } satisfies LanguageExtensions,
};
