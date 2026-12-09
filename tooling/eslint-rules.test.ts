// @vitest-environment node
import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import { beforeAll, describe, expect, it } from 'vitest';

const configFile = fileURLToPath(new URL('../eslint.config.js', import.meta.url));
const layersFixture = fileURLToPath(new URL('./fixtures/layers', import.meta.url));

let eslint: ESLint;

// The first lint loads eslint.config.js with all plugins (about 1–2 s, much more under full
// parallel load). Do it once here with its own timeout, not inside the first test.
beforeAll(async () => {
  eslint = new ESLint({
    cwd: layersFixture,
    overrideConfigFile: configFile,
    overrideConfig: [
      // The snippets belong to no tsconfig project, and the rules under test need no type information.
      tseslint.configs.disableTypeChecked,
      // Boundaries matches element patterns relative to this root, which defaults to process.cwd().
      { settings: { 'boundaries/root-path': layersFixture } },
    ],
  });
  await eslint.lintText('', { filePath: 'app/src/domain/warm-up.ts' });
}, 30_000);

async function lint(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((message) => message.ruleId ?? `fatal: ${message.message}`) ?? [];
}

describe('assertion rule', () => {
  it('rejects a test without an assertion', async () => {
    const code = "import { it } from 'vitest';\nit('does nothing', () => {});\n";

    expect(await lint('app/src/domain/probe.test.ts', code)).toContain('vitest/expect-expect');
  });

  it('accepts a test with an assertion', async () => {
    const code =
      "import { expect, it } from 'vitest';\nit('adds', () => {\n  expect(1 + 1).toBe(2);\n});\n";

    expect(await lint('app/src/domain/probe.test.ts', code)).toEqual([]);
  });

  it('accepts a type assertion', async () => {
    const code =
      "import { expectTypeOf, it } from 'vitest';\nit('types', () => {\n  expectTypeOf(1).toBeNumber();\n});\n";

    expect(await lint('app/src/domain/probe.test.ts', code)).toEqual([]);
  });
});

describe('no hard-coded UI text', () => {
  it.each([
    ['JSX text', '<p>Settings</p>'],
    ['Japanese JSX text', '<p>設定</p>'],
    ['German JSX text', '<p>Übersicht</p>'],
    ['an aria-label', '<nav aria-label="Main" />'],
    ['a title in braces', "<abbr title={'Hello'} />"],
    ['a template literal placeholder', '<input placeholder={`Search`} />'],
    ['an alt text', '<img alt="Logo" />'],
  ])('rejects %s', async (_case, jsx) => {
    const code = `export const view = ${jsx};\n`;

    expect(await lint('app/src/ui/probe.tsx', code)).toEqual(['no-restricted-syntax']);
  });

  it.each([
    ['text from t()', "<p>{t('settings.heading')}</p>"],
    ['an aria-label from t()', "<nav aria-label={t('nav.label')} />"],
    ['punctuation and whitespace only', '<p> · {count} / 3 </p>'],
    ['non-text attributes', '<input type="radio" name="language" value="de" />'],
  ])('accepts %s', async (_case, jsx) => {
    const code = `declare const t: (key: string) => string;\ndeclare const count: number;\nexport const view = ${jsx};\n`;

    // Other rules (unused declarations in the snippet) are not under test here.
    const messages = await lint('app/src/ui/probe.tsx', code);
    expect(messages).not.toContain('no-restricted-syntax');
    expect(messages.filter((message) => message.startsWith('fatal'))).toEqual([]);
  });

  it('allows literal text in test files', async () => {
    const code = 'export const view = <p>Settings</p>;\n';

    expect(await lint('app/src/ui/probe.test.tsx', code)).toEqual([]);
  });
});

describe('layer boundaries', () => {
  it.each([
    ['ui', 'adapters', 'app/src/ui/probe.ts', '../adapters/repository'],
    ['domain', 'application', 'app/src/domain/probe.ts', '../application/use-case'],
    ['domain', 'ui', 'app/src/domain/probe.ts', '../ui/view'],
    ['application', 'adapters', 'app/src/application/probe.ts', '../adapters/repository'],
    ['application', 'ui', 'app/src/application/probe.ts', '../ui/view'],
    ['adapters', 'ui', 'app/src/adapters/probe.ts', '../ui/view'],
    ['domain', 'react', 'app/src/domain/probe.ts', 'react'],
    ['application', 'react-dom', 'app/src/application/probe.ts', 'react-dom/client'],
    ['domain', 'react-router', 'app/src/domain/probe.ts', 'react-router'],
    ['ui', 'dexie', 'app/src/ui/probe.ts', 'dexie'],
    ['domain', 'a language module', 'app/src/domain/probe.ts', '../../../modules/xx/module.json'],
    [
      'application',
      'a language module',
      'app/src/application/probe.ts',
      '../../../modules/xx/module.json',
    ],
    ['ui', 'a language module', 'app/src/ui/probe.ts', '../../../modules/xx/module.json'],
    ['ui outside dev pages', 'test data', 'app/src/ui/probe.ts', '../../../testdata/sample.json'],
    ['domain', 'test data', 'app/src/domain/probe.ts', '../../../testdata/sample.json'],
    [
      'a language module',
      'application',
      'modules/xx/probe.ts',
      '../../app/src/application/use-case',
    ],
    ['a language module', 'ui', 'modules/xx/probe.ts', '../../app/src/ui/view'],
    ['a language module', 'adapters', 'modules/xx/probe.ts', '../../app/src/adapters/repository'],
    ['a language module', 'react', 'modules/xx/probe.ts', 'react'],
    [
      'application',
      'in-memory adapters',
      'app/src/application/probe.ts',
      '../adapters/in-memory/repository',
    ],
    [
      'an application test',
      'other adapters',
      'app/src/application/probe.test.ts',
      '../adapters/repository',
    ],
    [
      'a domain test',
      'in-memory adapters',
      'app/src/domain/probe.test.ts',
      '../adapters/in-memory/repository',
    ],
    [
      'a ui test helper',
      'other adapters',
      'app/src/ui/testing/probe.ts',
      '../../adapters/repository',
    ],
  ])('rejects %s importing %s', async (_from, _to, filePath, source) => {
    expect(await lint(filePath, `import '${source}';\n`)).toEqual(['boundaries/dependencies']);
  });

  it('rejects production code importing test helpers', async () => {
    expect(await lint('app/src/ui/probe.ts', "import './testing/helper';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });

  it('allows tests importing test helpers', async () => {
    expect(await lint('app/src/ui/probe.test.ts', "import './testing/helper';\n")).toEqual([]);
  });

  it.each([
    ['ui', 'application', 'app/src/ui/probe.ts', '../application/use-case'],
    ['ui', 'domain', 'app/src/ui/probe.ts', '../domain/model'],
    ['ui', 'react', 'app/src/ui/probe.ts', 'react'],
    ['application', 'domain', 'app/src/application/probe.ts', '../domain/model'],
    ['adapters', 'application', 'app/src/adapters/probe.ts', '../application/use-case'],
    ['adapters', 'dexie', 'app/src/adapters/probe.ts', 'dexie'],
    [
      'an application test',
      'in-memory adapters',
      'app/src/application/probe.test.ts',
      '../adapters/in-memory/repository',
    ],
    [
      'a ui test',
      'in-memory adapters',
      'app/src/ui/probe.test.tsx',
      '../adapters/in-memory/repository',
    ],
    [
      'a ui test helper',
      'in-memory adapters',
      'app/src/ui/testing/probe.ts',
      '../../adapters/in-memory/repository',
    ],
    ['main.tsx', 'adapters', 'app/src/main.tsx', './adapters/repository'],
    ['main.tsx', 'ui', 'app/src/main.tsx', './ui/view'],
    ['main.tsx', 'a language module', 'app/src/main.tsx', '../../modules/xx/module.json'],
    ['a language module', 'domain', 'modules/xx/probe.ts', '../../app/src/domain/model'],
    ['a language module', 'its own files', 'modules/xx/probe.ts', './module.json'],
    ['a module test', 'domain', 'modules/xx/probe.test.ts', '../../app/src/domain/model'],
    ['a dev page', 'test data', 'app/src/ui/dev/probe.ts', '../../../../testdata/sample.json'],
  ])('allows %s importing %s', async (_from, _to, filePath, source) => {
    expect(await lint(filePath, `import '${source}';\n`)).toEqual([]);
  });
});
