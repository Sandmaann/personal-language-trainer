// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Production code of domain and application; tests and test helpers may use any language. */
function coreSourceFiles(): string[] {
  return ['app/src/domain', 'app/src/application'].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.ts$/.test(file) && !/\.test\.ts$/.test(file))
      .filter((file) => !file.split(sep).includes('testing'))
      .map((file) => join(dir, file)),
  );
}

const JAPANESE_SCRIPT = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

// A guard rail, not proof: language rules belong in modules/<lang>/ (ADR 0007), and Japanese
// text in the core is the most likely sign that one leaked in.
describe('language-neutral core', () => {
  it('finds core files to check', () => {
    expect(coreSourceFiles().length).toBeGreaterThan(0);
  });

  it('contains no kana or kanji in domain and application code', () => {
    const found = coreSourceFiles()
      .filter((file) => JAPANESE_SCRIPT.test(readFileSync(join(root, file), 'utf8')))
      .map((file) => file.split(sep).join('/'));
    expect(found).toEqual([]);
  });

  it.each(['食[た]べる', 'カード', '漢字'])('recognises %s as Japanese script', (text) => {
    expect(JAPANESE_SCRIPT.test(text)).toBe(true);
  });

  it.each(['Wasser', 'Übersicht', 'N5 → meaning'])('does not flag %s', (text) => {
    expect(JAPANESE_SCRIPT.test(text)).toBe(false);
  });
});
