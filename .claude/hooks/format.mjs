// PostToolUse hook: formats the file Claude just edited with the project's Prettier.
// Cross-platform (no jq needed). Never blocks Claude: always exits 0.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const file = input?.tool_input?.file_path;
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const prettierBin = join(projectDir, 'node_modules', 'prettier', 'bin', 'prettier.cjs');

  if (file && existsSync(file) && existsSync(prettierBin)) {
    execFileSync(process.execPath, [prettierBin, '--write', '--ignore-unknown', file], {
      cwd: projectDir,
      stdio: 'ignore',
    });
  }
} catch {
  // Formatting is a convenience; lint and CI still enforce style.
}
process.exit(0);
