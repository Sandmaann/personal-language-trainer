// @vitest-environment node
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const domainConfig = fileURLToPath(new URL('../tsconfig.domain.json', import.meta.url));
const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/domain-globals/${name}`, import.meta.url));

function missingNames(file: string): string[] {
  const config: unknown = ts.readConfigFile(domainConfig, (path) => ts.sys.readFile(path)).config;
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, repositoryRoot);
  const program = ts.createProgram([file], options);
  // TypeScript reports unknown globals with several codes (2304, 2584, …); the message names them all.
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '))
    .flatMap((message) => /^Cannot find name '([^']+)'/.exec(message)?.[1] ?? []);
}

describe('domain type environment', () => {
  it('does not know browser or Node globals', () => {
    expect(missingNames(fixture('uses-browser-api.ts'))).toEqual([
      'document',
      'localStorage',
      'crypto',
    ]);
  });

  it('knows ECMAScript built-ins such as Date and Intl', () => {
    expect(missingNames(fixture('uses-ecmascript-only.ts'))).toEqual([]);
  });
});
