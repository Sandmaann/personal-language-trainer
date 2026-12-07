// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const commitlintBin = createRequire(import.meta.url).resolve('@commitlint/cli/cli.js');

const trailer = 'Refs #37\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>';

function lint(message: string) {
  const result = spawnSync(process.execPath, [commitlintBin], {
    cwd: repositoryRoot,
    input: message,
    encoding: 'utf8',
  });
  return { exitCode: result.status, output: result.stdout + result.stderr };
}

describe('commitlint configuration', () => {
  it.each([
    `feat(cards): add reveal stages\n\n${trailer}`,
    `fix: keep focus after closing the dialog\n\nThe dialog restored focus to the body.\n\n${trailer}`,
    `chore: ${'x'.repeat(65)}\n\n${trailer}`,
  ])('accepts a conventional commit: %s', (message) => {
    const { exitCode, output } = lint(message);

    expect(output).not.toContain('✖');
    expect(exitCode).toBe(0);
  });

  it.each([
    ['a missing type', 'add reveal stages', 'type-empty'],
    ['an unknown type', 'feature: add reveal stages', 'type-enum'],
    ['the revert type', 'revert: add reveal stages', 'type-enum'],
    ['a header longer than 72 characters', `chore: ${'x'.repeat(66)}`, 'header-max-length'],
    ['an upper-case subject', 'feat: Add reveal stages', 'subject-case'],
    ['a trailing period', 'feat: add reveal stages.', 'subject-full-stop'],
  ])('rejects %s', (_case, header, rule) => {
    const { exitCode, output } = lint(`${header}\n\n${trailer}`);

    expect(output).toContain(`[${rule}]`);
    expect(exitCode).toBe(1);
  });

  it('warns but does not fail when the issue reference is missing', () => {
    const { exitCode, output } = lint('docs: fix a typo in the readme');

    expect(output).toContain('references-empty');
    expect(exitCode).toBe(0);
  });
});
