/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { pwaOptions } from './pwa.config.ts';

const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: 'app',
  plugins: [react(), VitePWA(pwaOptions)],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  test: {
    // Vite serves from app/, but tests also live in tooling/.
    root: repositoryRoot,
    environment: 'jsdom',
    setupFiles: ['tooling/vitest.setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['app/src/domain/**', 'app/src/application/**'],
      reporter: ['text'],
      thresholds: {
        lines: 90,
        branches: 90,
        functions: 90,
        statements: 90,
      },
    },
  },
});
