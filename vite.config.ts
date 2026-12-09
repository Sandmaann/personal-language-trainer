import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { configDefaults } from 'vitest/config';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { CONTENT_SECURITY_POLICY } from './csp.config.ts';
import { pwaOptions } from './pwa.config.ts';
import { contentSecurityPolicy } from './tooling/vite/content-security-policy.ts';
import { inlineAssetsExceptFonts } from './tooling/vite/inline-assets.ts';
import { thirdPartyLicenses } from './tooling/vite/third-party-licenses.ts';

const repositoryRoot = fileURLToPath(new URL('.', import.meta.url));

// Code shipped outside the modules the licence plugin sees: the Workbox modules that generateSW
// bundles into the service worker, and the virtual:pwa-register client of vite-plugin-pwa.
const EXTRA_LICENSED_PACKAGES = [
  'vite-plugin-pwa',
  'workbox-cacheable-response',
  'workbox-core',
  'workbox-expiration',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
];

export default defineConfig({
  root: 'app',
  // GitHub Pages serves the app under /<repository>/; the Pages workflow sets BASE_PATH.
  base: process.env['BASE_PATH'] ?? '/',
  plugins: [
    react(),
    VitePWA(pwaOptions),
    contentSecurityPolicy(CONTENT_SECURITY_POLICY),
    thirdPartyLicenses({ root: repositoryRoot, extraPackages: EXTRA_LICENSED_PACKAGES }),
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: inlineAssetsExceptFonts,
    // Every browser with service workers supports modulepreload; the polyfill would be the only
    // Vite runtime code in the bundle.
    modulePreload: { polyfill: false },
  },
  test: {
    // Vite serves from app/, but tests also live in tooling/ and modules/.
    root: repositoryRoot,
    environment: 'jsdom',
    setupFiles: ['tooling/vitest.setup.ts'],
    // A Stryker sandbox left behind by an aborted run would otherwise add a second copy of every test.
    exclude: [...configDefaults.exclude, '.stryker-tmp/**'],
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
