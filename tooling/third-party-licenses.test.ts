// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { describe, expect, it } from 'vitest';
import viteConfig from '../vite.config.ts';
import {
  formatLicenses,
  packageOfModule,
  readPackageLicense,
  type PackageLicense,
} from './vite/third-party-licenses.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

describe('packageOfModule', () => {
  it('finds a plain package', () => {
    expect(packageOfModule('/repo/node_modules/react/cjs/react.production.js')).toEqual({
      name: 'react',
      dir: '/repo/node_modules/react',
    });
  });

  it('finds a scoped package', () => {
    expect(packageOfModule('/repo/node_modules/@scope/pkg/dist/index.js')?.name).toBe('@scope/pkg');
  });

  it('uses the innermost package of nested node_modules', () => {
    expect(packageOfModule('/repo/node_modules/a/node_modules/b/index.js')).toEqual({
      name: 'b',
      dir: '/repo/node_modules/a/node_modules/b',
    });
  });

  it('handles Windows paths', () => {
    expect(packageOfModule('D:\\repo\\node_modules\\zod\\v4\\index.js')).toEqual({
      name: 'zod',
      dir: 'D:/repo/node_modules/zod',
    });
  });

  it.each(['/repo/app/src/main.tsx', '\0virtual:pwa-register', '/repo/node_modules/@scope'])(
    'ignores %s',
    (id) => {
      expect(packageOfModule(id)).toBeUndefined();
    },
  );
});

describe('formatLicenses', () => {
  const zod: PackageLicense = { name: 'zod', version: '4.0.0', license: 'MIT', text: 'MIT text' };
  const dexie: PackageLicense = {
    name: 'dexie',
    version: '4.0.0',
    license: 'Apache-2.0',
    text: undefined,
  };

  it('lists each package once, sorted, with its licence text', () => {
    const text = formatLicenses([zod, dexie, zod]);

    expect(text.match(/^zod 4\.0\.0$/gm)).toHaveLength(1);
    expect(text.indexOf('dexie 4.0.0')).toBeLessThan(text.indexOf('zod 4.0.0'));
    expect(text).toContain('License: MIT\n\nMIT text');
  });

  it('names the licence when a package ships no licence file', () => {
    expect(formatLicenses([dexie])).toContain('ships no licence file; see the Apache-2.0 licence');
  });
});

describe('readPackageLicense', () => {
  it('reads name, version, licence and text from an installed package', () => {
    const zod = readPackageLicense(`${root}node_modules/zod`);
    const manifest = JSON.parse(readFileSync(`${root}node_modules/zod/package.json`, 'utf8')) as {
      version: string;
    };

    expect(zod).toMatchObject({ name: 'zod', version: manifest.version, license: 'MIT' });
    expect(zod.text).toContain('Permission is hereby granted');
  });
});

describe('third-party licences plugin', () => {
  it('runs in production builds', () => {
    const plugins = (viteConfig.plugins ?? []).flat() as Plugin[];
    const plugin = plugins.find((candidate) => candidate.name === 'third-party-licenses');

    expect(plugin?.apply).toBe('build');
  });
});
