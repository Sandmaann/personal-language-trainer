// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SOURCE_CODE_URL } from '../app/src/ui/licenses/credits.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Files that make up the shipped app, apart from npm packages. */
function appSourceFiles(): string[] {
  const sources = readdirSync(join(root, 'app/src'), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(ts|tsx|css|json)$/.test(file))
    .map((file) => join('app/src', file));
  return ['app/index.html', 'pwa.config.ts', 'csp.config.ts', ...sources];
}

const EXTERNAL_URL = /(?:https?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;

/**
 * The only file allowed to name another host: the link to the source code, which the learner
 * opens; navigation they start, not a request by the app.
 */
const LINKS_FILE = join('app/src/ui/licenses/credits.ts');

function externalUrls(file: string): string[] {
  return readFileSync(join(root, file), 'utf8').match(EXTERNAL_URL) ?? [];
}

describe('no external resources', () => {
  it('ships no URL to another host in app code, styles or index.html', () => {
    const found = appSourceFiles()
      .filter((file) => file !== LINKS_FILE)
      .flatMap((file) => externalUrls(file).map((url) => `${file.split(sep).join('/')}: ${url}`));
    expect(found).toEqual([]);
  });

  it('names no other host than the source code link', () => {
    expect(externalUrls(LINKS_FILE)).toEqual([new URL(SOURCE_CODE_URL).origin]);
  });
});

const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
};
const lockfile = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
  packages: Record<string, unknown>;
};

/**
 * Every package that ends up in the app. A new entry is a conscious change: check that it
 * makes no network requests and collects nothing (SPEC §3.2) before adding it here.
 */
const APPROVED_RUNTIME_DEPENDENCIES = [
  '@fontsource/klee-one',
  '@fontsource/pt-sans',
  '@fontsource/yuji-syuku',
  'dexie',
  'i18next',
  'react',
  'react-dom',
  'react-i18next',
  'react-router',
  // Scheduling (SPEC §9); checked: no network calls, only URLs in comments and messages.
  'ts-fsrs',
  'workbox-window',
  'zod',
];

/** Known tracking, analytics and error-reporting packages; `/` at the end marks a scope. */
const TRACKING_PACKAGES = [
  '@amplitude/',
  'amplitude-js',
  'analytics',
  '@bugsnag/',
  '@datadog/',
  '@firebase/analytics',
  '@fullstory/',
  '@hotjar/',
  'logrocket',
  '@microsoft/applicationinsights-web',
  '@microsoft/clarity',
  'mixpanel',
  'mixpanel-browser',
  '@newrelic/',
  'plausible-tracker',
  'posthog-js',
  'react-ga',
  'react-ga4',
  'rollbar',
  '@segment/',
  '@sentry/',
  '@vercel/analytics',
];

function isTrackingPackage(name: string): boolean {
  return TRACKING_PACKAGES.some((entry) =>
    entry.endsWith('/') ? name.startsWith(entry) : name === entry,
  );
}

describe('no tracking', () => {
  it('ships only approved runtime dependencies', () => {
    expect(Object.keys(packageJson.dependencies).sort()).toEqual(
      [...APPROVED_RUNTIME_DEPENDENCIES].sort(),
    );
  });

  it('installs no tracking or analytics package, not even indirectly', () => {
    const installed = Object.keys(lockfile.packages)
      .filter((path) => path.includes('node_modules/'))
      .map((path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length));
    expect(installed.filter(isTrackingPackage)).toEqual([]);
  });

  it('recognises tracking packages', () => {
    expect(isTrackingPackage('@sentry/browser')).toBe(true);
    expect(isTrackingPackage('posthog-js')).toBe(true);
    expect(isTrackingPackage('analytics-utils')).toBe(false);
  });
});
