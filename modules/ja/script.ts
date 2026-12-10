/**
 * Whether the text contains kana or kanji. Mixed text such as `JLPT 文法` counts too, so a
 * Japanese voice and Japanese glyphs are used for the Japanese part.
 */
export function containsJapanese(text: string): boolean {
  return /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(text);
}
