import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import boundaries from 'eslint-plugin-boundaries';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// React itself and React-bound packages such as react-router or react-i18next.
const reactPackages = ['react', 'react/**', 'react-*', 'react-*/**', '@testing-library/react'];

// JSX attributes that hold text users see or hear.
const textAttributes =
  '/^(aria-(label|description|roledescription|valuetext|placeholder)|title|alt|placeholder|label)$/';

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'tooling/fixtures', '.tmp', 'reports', '.stryker-tmp']),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['app/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // The domain gets no browser globals; tsconfig.domain.json enforces the same for types.
    files: ['app/src/**/*.{ts,tsx}'],
    ignores: ['app/src/domain/**'],
    languageOptions: { globals: globals.browser },
  },
  {
    // No hard-coded UI text (CLAUDE.md): visible text and accessible names come from t().
    // A guard rail, not proof: text passed through other props or variables is not caught.
    files: ['app/src/**/*.tsx'],
    // The dev-only component overview is not part of the product and stays untranslated.
    ignores: ['**/*.test.tsx', 'app/src/ui/dev/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/\\p{L}/u]',
          message: 'UI text must come from the language files (t()).',
        },
        {
          selector: `JSXAttribute[name.name=${textAttributes}] > Literal`,
          message: 'UI text must come from the language files (t()).',
        },
        {
          selector: `JSXAttribute[name.name=${textAttributes}] > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
          message: 'UI text must come from the language files (t()).',
        },
      ],
    },
  },
  {
    // Layer rule (SPEC §5): dependencies point inward only; main.tsx is the composition root.
    // Module code follows the domain rules (ADR 0008).
    files: ['app/src/**/*.{ts,tsx}', 'modules/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js'] } },
      'boundaries/files': [
        { category: 'entry', pattern: 'app/src/main.tsx' },
        // Test helpers under testing/ count as tests: they may use in-memory adapters too.
        {
          category: 'test',
          pattern: ['app/src/**/*.test.{ts,tsx}', 'app/src/**/testing/**', 'modules/**/*.test.ts'],
        },
      ],
      'boundaries/elements': [
        { type: 'domain', pattern: 'app/src/domain' },
        { type: 'application', pattern: 'app/src/application' },
        { type: 'adapters', pattern: 'app/src/adapters' },
        { type: 'ui', pattern: 'app/src/ui' },
        // Language modules (ADR 0007): configuration the composition root loads and validates.
        { type: 'modules', pattern: 'modules' },
        // Self-made sample data; only development pages may load it.
        { type: 'testdata', pattern: 'testdata' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          // Also evaluate npm packages and imports that resolve to no layer, instead of skipping them.
          checkAllOrigins: true,
          checkUnknownLocals: true,
          policies: [
            { allow: { to: { module: { origin: 'external' } } } },
            {
              from: { element: { type: 'domain' } },
              allow: { to: { element: { type: 'domain' } } },
            },
            {
              from: { element: { type: 'application' } },
              allow: { to: { element: { types: ['application', 'domain'] } } },
            },
            {
              from: { element: { type: 'adapters' } },
              allow: { to: { element: { types: ['adapters', 'application', 'domain'] } } },
            },
            {
              from: { element: { type: 'modules' } },
              allow: { to: { element: { types: ['modules', 'domain'] } } },
            },
            {
              from: { element: { type: 'ui' } },
              allow: { to: { element: { types: ['ui', 'application', 'domain'] } } },
            },
            {
              from: { element: { type: 'ui' }, file: { path: 'app/src/ui/dev/**' } },
              allow: { to: { element: { type: 'testdata' } } },
            },
            {
              // Use-case and hook tests run against in-memory adapters (CLAUDE.md); production code may not.
              from: { element: { types: ['application', 'ui'] }, file: { categories: 'test' } },
              allow: { to: { file: { path: 'app/src/adapters/in-memory/**' } } },
            },
            {
              from: { file: { categories: 'entry' } },
              allow: {
                to: { element: { types: ['domain', 'application', 'adapters', 'ui', 'modules'] } },
              },
            },
            {
              from: { element: { types: ['domain', 'application', 'modules'] } },
              disallow: { to: { module: { source: reactPackages } } },
              message: 'domain, application and modules must not depend on React',
            },
            {
              from: { element: { types: ['domain', 'application', 'ui', 'modules'] } },
              disallow: { to: { module: { source: 'dexie' } } },
              message: 'Dexie is only used inside adapters',
            },
          ],
        },
      ],
    },
  },
  {
    // Production code must not import test helpers.
    files: ['app/src/**/*.{ts,tsx}'],
    ignores: ['app/src/**/*.test.{ts,tsx}', 'app/src/**/testing/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/testing/**'], message: 'Test helpers are for tests only.' }] },
      ],
    },
  },
  {
    // Contract suites hold the repository tests but are imported by *.test.ts files.
    files: ['**/*.test.{ts,tsx}', 'app/src/adapters/contract-tests/*.contract.ts'],
    plugins: { vitest },
    rules: {
      ...vitest.configs.recommended.rules,
      // expectTypeOf assertions fail in `tsc -b`, which `npm run check` runs.
      'vitest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expectTypeOf'] }],
    },
  },
  {
    files: ['*.{js,ts}', '.claude/hooks/*.mjs', 'tooling/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
]);
