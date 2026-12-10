// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Vitest does not load CSS, so the tokens are checked as text.
const tokensCss = readFileSync(new URL('../app/src/ui/styles/tokens.css', import.meta.url), 'utf8');

type Declarations = Map<string, string>;

/** Returns the custom properties declared directly inside the first block opened by `selector`. */
function blockDeclarations(css: string, selector: string): Declarations {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`Selector not found: ${selector}`);
  }
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const declarations: Declarations = new Map();
  for (const match of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    const [, name, value] = match;
    if (name && value) {
      declarations.set(name, value.trim());
    }
  }
  return declarations;
}

function colours(declarations: Declarations): Declarations {
  return new Map([...declarations].filter(([name]) => name.startsWith('--color-')));
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const light = colours(blockDeclarations(tokensCss, ':root'));
const dark = colours(blockDeclarations(tokensCss, ":root[data-theme='dark']"));
const systemDark = colours(blockDeclarations(tokensCss, ':root:not([data-theme])'));

const TEXT_PAIRS = [
  ['--color-text', '--color-bg'],
  ['--color-text', '--color-surface'],
  ['--color-text-muted', '--color-bg'],
  ['--color-text-muted', '--color-surface'],
  ['--color-accent', '--color-bg'],
  ['--color-accent', '--color-surface'],
  ['--color-on-accent', '--color-accent'],
  ['--color-error', '--color-bg'],
  ['--color-stack-new', '--color-bg'],
  ['--color-stack-learning', '--color-bg'],
  ['--color-stack-review', '--color-bg'],
  ['--color-error', '--color-surface'],
] as const;

describe('design tokens', () => {
  it('defines the same colour variables in light and dark', () => {
    expect(light.size).toBeGreaterThan(0);
    expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
  });

  it('uses identical values for the explicit and the system dark theme', () => {
    expect(systemDark).toEqual(dark);
  });

  describe.each([
    ['light', light],
    ['dark', dark],
  ])('%s theme', (_name, theme) => {
    it.each(TEXT_PAIRS)('%s on %s reaches a contrast of at least 4.5:1', (fg, bg) => {
      expect(contrast(theme.get(fg) ?? '', theme.get(bg) ?? '')).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['--color-bg', '--color-surface'])(
      'keeps the focus ring visible on %s (at least 3:1)',
      (background) => {
        expect(
          contrast(theme.get('--color-focus') ?? '', theme.get(background) ?? ''),
        ).toBeGreaterThanOrEqual(3);
      },
    );
  });
});
