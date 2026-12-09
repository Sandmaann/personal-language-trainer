// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  testRunner: 'vitest',
  vitest: { configFile: 'vite.config.ts' },
  mutate: [
    'app/src/domain/**/*.ts',
    'app/src/application/**/*.ts',
    '!app/src/**/*.test.ts',
    '!app/src/**/testing/**',
  ],
  coverageAnalysis: 'perTest',
  // Target from SPEC §13: reported only, not enforced yet (no `break`).
  thresholds: { high: 80, low: 70, break: null },
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  // CI keeps this file in the Actions cache so later runs only test changed code.
  incrementalFile: 'reports/stryker-incremental.json',
};

export default config;
