import type { ManifestOptions, VitePWAOptions } from 'vite-plugin-pwa';

// Shown on the home screen and in the install dialog; swap the names here only.
export const APP_NAME = 'Personal Language Trainer';
export const APP_SHORT_NAME = '学 Trainer';

// Light theme values from app/src/ui/styles/tokens.css (--color-surface, --color-bg);
// tooling/pwa-config.test.ts keeps them in sync.
export const THEME_COLOR = '#ffffff';
export const BACKGROUND_COLOR = '#faf8f4';

export const manifest: Partial<ManifestOptions> = {
  name: APP_NAME,
  short_name: APP_SHORT_NAME,
  lang: 'en',
  display: 'standalone',
  // Relative to the manifest, so the app works under any base path (e.g. GitHub Pages).
  start_url: './',
  scope: './',
  theme_color: THEME_COLOR,
  background_color: BACKGROUND_COLOR,
  icons: [
    { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
    { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
    { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

/**
 * Precached on install (about 1.3 MB): the app shell, PT Sans and the Latin font slices.
 * The Japanese slices (about 11 MB in total) are cached when first used instead; offline, a
 * kanji whose slice was never loaded falls back to the system font. `.woff` is never cached,
 * since every browser with service workers uses `.woff2`.
 */
export const PRECACHE_PATTERNS = [
  // Manifest and its icons are added by the plugin itself.
  '**/*.{html,js,css,svg,ico,txt}',
  'assets/pt-sans-*.woff2',
  'assets/*-latin-*.woff2',
];
export const FONT_SLICE_PATTERN = /\.woff2$/;
export const FONT_CACHE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export const pwaOptions: Partial<VitePWAOptions> = {
  strategies: 'generateSW',
  registerType: 'prompt',
  // The app registers the service worker itself, so it can offer the update notice.
  injectRegister: false,
  manifest,
  workbox: {
    globPatterns: PRECACHE_PATTERNS,
    // Deep links such as /settings load the app shell, also offline.
    navigateFallback: 'index.html',
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        urlPattern: FONT_SLICE_PATTERN,
        // File names carry a content hash, so a cached slice never goes stale.
        handler: 'CacheFirst',
        options: {
          cacheName: 'fonts',
          cacheableResponse: { statuses: [200] },
          // Use refreshes the timestamp; drops slices left over from an older font version.
          expiration: { maxAgeSeconds: FONT_CACHE_MAX_AGE_SECONDS },
        },
      },
    ],
  },
  // No service worker on the dev server; test the PWA with `npm run build && npm run preview`.
  devOptions: { enabled: false },
};
