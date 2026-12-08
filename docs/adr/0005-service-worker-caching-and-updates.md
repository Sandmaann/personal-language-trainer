# 0005: Service worker, caching and updates

- Status: Accepted
- Date: 2026-12-08
- Issue: #2

## Context

SPEC §5 requires an installable PWA that works fully offline after the first load, and the milestone asks for an unobtrusive update notice without data loss. Vite PWA plugin was approved. The bundled fonts are large: about 11.6 MB of `.woff2`, nearly all of it Japanese slices of Klee One and Yuji Syuku. Phone testing needs an HTTPS host; the final hosting decision is deferred (SPEC §15).

## Decision

- **`generateSW` with `registerType: 'prompt'`.** Workbox generates the service worker from `pwa.config.ts`. A new version waits until the learner taps "Update"; nothing reloads on its own. Automatic updates were rejected because a reload in the middle of a study session is disruptive.
- **Update through a port.** `AppUpdates` in `application/ports`, implemented by a service worker adapter that receives `registerSW` from `main.tsx`, and by an in-memory fake for tests.
- **Precache the shell, cache font slices on use.** Precached (about 1.3 MB): HTML, JS, CSS, icons, licence texts, PT Sans and the Latin font slices. Other `.woff2` slices are cached cache-first when first needed. `.woff` is never cached. Precaching all fonts (about 12 MB on install) and precaching only Klee One 400 (about 3.3 MB more) were considered.
- **Deep links:** the service worker serves `index.html` for navigations; on GitHub Pages a copied `404.html` covers the first visit.
- **Test host GitHub Pages**, deployed from `main` by GitHub Actions under `/<repository>/` via `BASE_PATH`. The manifest uses relative `start_url` and `scope`, so the app runs under any base path.

## Consequences

- Install stays small, but offline a kanji whose slice was never loaded shows in the system font until the device is online again. Online, a new slice may show the system font for a moment (`font-display: swap`).
- Font slices unused for a year are removed from the runtime cache, so renamed slices after a font update do not pile up.
- The service worker exists only in production builds; offline behaviour is tested with `npm run build && npm run preview` and on the phone, not in unit tests.
- Moving to another host means changing `BASE_PATH` and the deploy workflow, nothing in the app.
- `workbox-build` 7.4.1 still asks for `glob` 11, which has audit advisories. An `overrides` entry in `package.json` pins `glob` 15 for it; remove it once `workbox-build` updates.
