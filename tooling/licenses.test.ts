// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT_CREDITS } from '../app/src/ui/licenses/credits.ts';

const publicDir = new URL('../app/public/', import.meta.url);
const fontsCss = readFileSync(new URL('../app/src/ui/styles/fonts.css', import.meta.url), 'utf8');

describe('font credits', () => {
  it('credit every shipped font licence, and only those', () => {
    const shipped = readdirSync(new URL('licenses/', publicDir))
      .filter((file) => file.endsWith('-OFL.txt'))
      .map((file) => `licenses/${file}`)
      .sort();

    expect(FONT_CREDITS.map((font) => font.licenseFile).sort()).toEqual(shipped);
  });

  it.each(FONT_CREDITS)('quote the copyright line of $name', (font) => {
    const licence = readFileSync(new URL(font.licenseFile, publicDir), 'utf8');

    expect(licence.startsWith(font.copyright)).toBe(true);
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });

  it.each(FONT_CREDITS)('name a font the app actually uses: $name', (font) => {
    expect(fontsCss).toContain(`'${font.name}'`);
  });
});
