// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  APP_NAME,
  APP_SHORT_NAME,
  BACKGROUND_COLOR,
  manifest,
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
