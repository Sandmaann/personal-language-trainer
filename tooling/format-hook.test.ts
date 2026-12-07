// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const hook = join(repositoryRoot, '.claude', 'hooks', 'format.mjs');
const tmpRoot = join(repositoryRoot, '.tmp');

const unformatted = 'const   x = {a:1,\n  b:"two"}\n';
const formatted = "const x = { a: 1, b: 'two' };\n";

let workDir: string;

function runHook(stdin: string, projectDir = repositoryRoot) {
  return spawnSync(process.execPath, [hook], {
    input: stdin,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
}

function writeFile(path: string, content: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}

function hookInput(filePath: string) {
  return JSON.stringify({ tool_name: 'Write', tool_input: { file_path: filePath } });
}

beforeEach(() => {
  mkdirSync(tmpRoot, { recursive: true });
  workDir = mkdtempSync(join(tmpRoot, 'format-hook-'));
});

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

describe('format hook', () => {
  it('formats the edited file with the project Prettier config', () => {
    const file = writeFile(join(workDir, 'probe.ts'), unformatted);

    const result = runHook(hookInput(file));

    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(formatted);
  });

  it('leaves files outside the project directory untouched', () => {
    const projectDir = join(workDir, 'project');
    mkdirSync(projectDir);
    const file = writeFile(join(workDir, 'outside.ts'), unformatted);

    const result = runHook(hookInput(file), projectDir);

    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(unformatted);
  });

  it('leaves files listed in .prettierignore untouched', () => {
    const file = writeFile(join(workDir, 'dist', 'bundle.ts'), unformatted);

    const result = runHook(hookInput(file));

    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(unformatted);
  });

  it('exits 0 and keeps the file when it does not parse', () => {
    const broken = 'const x = {\n';
    const file = writeFile(join(workDir, 'broken.ts'), broken);

    const result = runHook(hookInput(file));

    expect(result.status).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(broken);
  });

  it.each([
    ['invalid JSON', 'not json'],
    ['input without a file path', JSON.stringify({ tool_input: {} })],
    ['a file that does not exist', hookInput(join(tmpRoot, 'missing', 'file.ts'))],
  ])('exits 0 on %s', (_case, stdin) => {
    expect(runHook(stdin).status).toBe(0);
  });
});
