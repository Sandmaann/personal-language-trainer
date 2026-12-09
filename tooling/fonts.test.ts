// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Vitest does not load CSS, so the font setup is checked as text.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const fontsCss = read('app/src/ui/styles/fonts.css');

const GENERIC_FAMILIES = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'system-ui']);

const fontPackages = [
  ...new Set([...fontsCss.matchAll(/@import '@fontsource\/([\w-]+)\//g)].map((m) => m[1] ?? '')),
];

const fontVariables = new Map(
  [...fontsCss.matchAll(/(--font-[\w-]+):\s*([^;]+);/g)].map((m) => [
    m[1] ?? '',
    (m[2] ?? '').split(',').map((part) => part.trim()),
  ]),
);

/** Follows var(--font-…) references to the last family a stack falls back to. */
function lastFamily(variable: string): string {
  const last = fontVariables.get(variable)?.at(-1) ?? '';
  const reference = /^var\((--font-[\w-]+)\)$/.exec(last)?.[1];
  return reference ? lastFamily(reference) : last;
}

describe('bundled fonts', () => {
  it('imports fonts only from fontsource packages', () => {
    expect(fontPackages).toEqual(['pt-sans', 'klee-one', 'yuji-syuku']);
  });

  it.each(fontPackages)('ships the licence of %s unchanged', (fontPackage) => {
    const shipped = `app/public/licenses/${fontPackage}-OFL.txt`;
    expect(existsSync(new URL(`../${shipped}`, import.meta.url))).toBe(true);
    expect(read(shipped)).toBe(read(`node_modules/@fontsource/${fontPackage}/LICENSE`));
  });

  it('defines the UI, Japanese and display font variables', () => {
    expect([...fontVariables.keys()]).toEqual(['--font-ui', '--font-ja', '--font-display']);
  });

  it.each(['--font-ui', '--font-ja', '--font-display'])(
    '%s falls back to a system font',
    (variable) => {
      expect(GENERIC_FAMILIES).toContain(lastFamily(variable));
    },
  );
});
