// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APP_NAME,
  APP_SHORT_NAME,
  BACKGROUND_COLOR,
  FONT_SLICE_PATTERN,
  manifest,
  PRECACHE_PATTERNS,
  pwaOptions,
  THEME_COLOR,
} from '../pwa.config.ts';

const tokensCss = readFileSync(new URL('../app/src/ui/styles/tokens.css', import.meta.url), 'utf8');

/** Light theme value of a colour token (first declaration in :root). */
function lightToken(name: string): string | undefined {
  const declaration = tokensCss.split('\n').find((line) => line.trim().startsWith(`${name}:`));
  return declaration?.split(':')[1]?.replace(';', '').trim();
}

describe('web app manifest', () => {
  it('starts without browser chrome', () => {
    expect(manifest.display).toBe('standalone');
  });

  it('uses the names from one place', () => {
    expect(manifest.name).toBe(APP_NAME);
    expect(manifest.short_name).toBe(APP_SHORT_NAME);
  });

  it('works under any base path', () => {
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
  });

  it('takes its colours from the light theme tokens', () => {
    expect(THEME_COLOR).toBe(lightToken('--color-surface'));
    expect(BACKGROUND_COLOR).toBe(lightToken('--color-bg'));
  });

  it('offers 192 and 512 icons and a maskable icon, all present in public/', () => {
    const icons = manifest.icons ?? [];
    expect(icons.map((icon) => [icon.sizes, icon.purpose ?? 'any'].join(' '))).toEqual(
      expect.arrayContaining(['192x192 any', '512x512 any', '512x512 maskable']),
    );
    for (const icon of icons) {
      expect(existsSync(new URL(`../app/public/${icon.src}`, import.meta.url))).toBe(true);
    }
  });

  it('is part of the plugin options, with registration left to the app', () => {
    expect(pwaOptions.manifest).toBe(manifest);
    expect(pwaOptions.registerType).toBe('prompt');
    expect(pwaOptions.injectRegister).toBe(false);
  });
});

const precached = (file: string) => PRECACHE_PATTERNS.some((pattern) => matchesGlob(file, pattern));

describe('offline caching', () => {
  it.each([
    'index.html',
    'assets/index-D4Dshhwy.js',
    'assets/index-DMZxbb5J.css',
    'icon.svg',
    'licenses/klee-one-OFL.txt',
    'assets/pt-sans-latin-400-normal-Bk2a9xQ1.woff2',
    'assets/klee-one-latin-ext-600-normal-C3dF0aZ9.woff2',
    'assets/yuji-syuku-latin-400-normal-a1B2c3D4.woff2',
  ])('precaches %s', (file) => {
    expect(precached(file)).toBe(true);
  });

  it.each([
    'assets/klee-one-42-400-normal-a1B2c3D4.woff2',
    'assets/yuji-syuku-7-400-normal-a1B2c3D4.woff2',
    'assets/klee-one-latin-400-normal-a1B2c3D4.woff',
    'assets/pt-sans-latin-400-normal-a1B2c3D4.woff',
  ])('does not precache %s', (file) => {
    expect(precached(file)).toBe(false);
  });

  it('caches woff2 font slices on first use, cache-first', () => {
    const [fontRule] = pwaOptions.workbox?.runtimeCaching ?? [];
    expect(fontRule?.urlPattern).toBe(FONT_SLICE_PATTERN);
    expect(fontRule?.handler).toBe('CacheFirst');
    expect(FONT_SLICE_PATTERN.test('/assets/klee-one-42-400-normal-a1B2c3D4.woff2')).toBe(true);
    expect(FONT_SLICE_PATTERN.test('/assets/klee-one-42-400-normal-a1B2c3D4.woff')).toBe(false);
  });

  it('serves the app shell for deep links', () => {
    expect(pwaOptions.workbox?.globPatterns).toBe(PRECACHE_PATTERNS);
    expect(pwaOptions.workbox?.navigateFallback).toBe('index.html');
  });
});
