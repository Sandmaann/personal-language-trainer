import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export interface PackageLicense {
  name: string;
  version: string;
  license: string;
  /** Licence text from the package, or `undefined` if it ships none. */
  text: string | undefined;
}

export interface PackageLocation {
  name: string;
  dir: string;
}

const NODE_MODULES = '/node_modules/';

/** Package that a bundled module belongs to, or `undefined` for app code and virtual modules. */
export function packageOfModule(moduleId: string): PackageLocation | undefined {
  const id = moduleId.replaceAll('\\', '/');
  const start = id.lastIndexOf(NODE_MODULES);
  if (id.startsWith('\0') || start === -1) {
    return undefined;
  }
  const rest = id.slice(start + NODE_MODULES.length).split('/');
  const nameLength = rest[0]?.startsWith('@') ? 2 : 1;
  if (rest.length <= nameLength) {
    return undefined;
  }
  const name = rest.slice(0, nameLength).join('/');
  return { name, dir: id.slice(0, start + NODE_MODULES.length) + name };
}

const LICENSE_FILE = /^(licen[cs]e|copying)(\.|-|$)/i;

export function readPackageLicense(dir: string): PackageLicense {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    license?: string;
  };
  const licenseFile = readdirSync(dir).find((file) => LICENSE_FILE.test(file));
  return {
    name: manifest.name,
    version: manifest.version,
    license: manifest.license ?? 'unknown',
    text: licenseFile ? readFileSync(join(dir, licenseFile), 'utf8').trim() : undefined,
  };
}

export function formatLicenses(packages: PackageLicense[]): string {
  const unique = new Map(packages.map((entry) => [`${entry.name}@${entry.version}`, entry]));
  const sorted = [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
  const sections = sorted.map((entry) =>
    [
      `${entry.name} ${entry.version}`,
      `License: ${entry.license}`,
      '',
      entry.text ?? `The package ships no licence file; see the ${entry.license} licence.`,
    ].join('\n'),
  );
  return [
    'Third-party software included in this app',
    '',
    ...sections.map((section) => `${'='.repeat(72)}\n${section}\n`),
  ].join('\n');
}

export interface ThirdPartyLicensesOptions {
  /** Repository root, to find `node_modules` and the app's own `LICENSE`. */
  root: string;
  /** Packages shipped outside the Vite bundle, e.g. the Workbox modules in the service worker. */
  extraPackages: string[];
}

/**
 * Writes `licenses/third-party.txt` with the licence of every npm package that ends up in the
 * bundle, and `licenses/AGPL-3.0.txt` with the app's own licence (production builds only).
 */
export function thirdPartyLicenses({ root, extraPackages }: ThirdPartyLicensesOptions): Plugin {
  return {
    name: 'third-party-licenses',
    apply: 'build',
    generateBundle(_options, bundle) {
      const dirs = new Map<string, string>();
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') {
          continue;
        }
        for (const [id, module] of Object.entries(output.modules)) {
          const location = packageOfModule(id);
          if (location && module.renderedLength > 0) {
            dirs.set(location.dir, location.name);
          }
        }
      }
      for (const name of extraPackages) {
        const dir = join(root, 'node_modules', name);
        if (!existsSync(dir)) {
          this.error(`third-party-licenses: package ${name} is not installed`);
        }
        dirs.set(dir, name);
      }

      this.emitFile({
        type: 'asset',
        fileName: 'licenses/third-party.txt',
        source: formatLicenses([...dirs.keys()].map(readPackageLicense)),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'licenses/AGPL-3.0.txt',
        source: readFileSync(join(root, 'LICENSE'), 'utf8'),
      });
    },
  };
}
