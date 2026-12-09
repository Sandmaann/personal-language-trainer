// @vitest-environment node
import { describe, expect, it } from 'vitest';
import viteConfig from '../vite.config.ts';
import { inlineAssetsExceptFonts } from './vite/inline-assets.ts';

describe('inline assets', () => {
  it.each([
    '/node_modules/@fontsource/pt-sans/files/pt-sans-latin-400-normal.woff',
    '/node_modules/@fontsource/klee-one/files/klee-one-0-400-normal.woff2',
    '/fonts/Example.TTF',
  ])('never inlines the font file %s', (file) => {
    expect(inlineAssetsExceptFonts(file)).toBe(false);
  });

  it('leaves other assets to the default limit', () => {
    expect(inlineAssetsExceptFonts('/app/src/ui/icon.svg')).toBeUndefined();
  });

  it('is the build setting', () => {
    expect(viteConfig.build?.assetsInlineLimit).toBe(inlineAssetsExceptFonts);
  });
});
