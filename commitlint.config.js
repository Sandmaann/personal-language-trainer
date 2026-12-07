// Conventional Commits as described in CLAUDE.md ("Git, commits and pull requests").
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'docs', 'test', 'refactor', 'chore', 'build', 'ci', 'perf', 'style'],
    ],
    'header-max-length': [2, 'always', 72],
    // Warning only: not every commit belongs to an issue (e.g. maintainer chores).
    'references-empty': [1, 'never'],
  },
};
