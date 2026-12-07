// PostToolUse hook: formats the file Claude just edited with the project's Prettier.
// Uses the Prettier Node API, so no shell, npx or jq is involved (works the same on Windows).
// Never blocks Claude: always exits 0. Lint, the pre-commit hook and CI still enforce style.
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

function isInside(directory, file) {
  const path = relative(directory, file);
  return path !== '' && !path.startsWith('..') && !isAbsolute(path);
}

async function formatEditedFile() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const filePath = input?.tool_input?.file_path;
  if (typeof filePath !== 'string') return;

  const projectDir = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
  const file = resolve(projectDir, filePath);
  if (!isInside(projectDir, file)) return;

  const prettier = await import('prettier');
  // Only .prettierignore: gitignored files Claude edits (e.g. CLAUDE.local.md) may be formatted.
  const info = await prettier.getFileInfo(file, {
    ignorePath: join(projectDir, '.prettierignore'),
  });
  if (info.ignored || info.inferredParser === null) return;

  const source = readFileSync(file, 'utf8');
  const options = await prettier.resolveConfig(file);
  const formatted = await prettier.format(source, { ...options, filepath: file });
  if (formatted !== source) writeFileSync(file, formatted);
}

try {
  await formatEditedFile();
} catch {
  // Invalid input, missing file, missing Prettier or a syntax error: leave the file as it is.
}
process.exit(0);
