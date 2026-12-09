# 0006: Content Security Policy and licence notices

- Status: Accepted
- Date: 2026-12-08
- Issue: #6

## Context

SPEC §3.2 allows no network access at runtime except for features the learner triggers, and §12 asks for "Privacy" and "Sources & licences" pages. The milestone requires a Content Security Policy that restricts connections to the app's own origin. The test host GitHub Pages cannot set response headers, and the Vite dev server needs inline scripts for hot reload. The bundle includes npm packages (MIT, Apache-2.0) whose licences ask for their notices to travel with copies; the app itself is AGPL-3.0.

## Decision

- **CSP as a `<meta>` tag in production builds.** A build-only Vite plugin (`tooling/vite/content-security-policy.ts`) adds the policy from `csp.config.ts` as the first element of `<head>`. Headers were not possible on GitHub Pages; a static tag in `index.html` would break the dev server.
- **Strict `'self'` policy.** Every fetch directive is `'self'` (`object-src 'none'`), plus `base-uri` and `form-action 'self'`. No `unsafe-inline`, `unsafe-eval`, `data:` or `blob:`. Font files are never inlined (`build.assetsInlineLimit`), and zod runs `jitless` so it does not probe `eval`.
- **Licence notices generated at build time.** An own Vite plugin (`tooling/vite/third-party-licenses.ts`) collects the npm packages rendered into the bundle, plus the Workbox modules of the service worker, and writes their licence texts to `licenses/third-party.txt`; it also ships the AGPL text. `rollup-plugin-license` was considered; the own plugin avoids a dependency for about 100 lines.
- **Guards as tests.** App code, styles and `index.html` may not name another host except the source code link; runtime dependencies must be on an approved list; known tracking packages may not appear in the lockfile.

## Consequences

- A meta CSP ignores `frame-ancestors` and has no reporting. Both, and real security headers, come with the hosting decision (SPEC §15).
- The policy cannot be widened at runtime. Allowing an AI provider the learner configures needs a decision in the AI milestone (for example a fixed list of provider origins in the build, or a proxy on the app's origin).
- The dev server runs without the policy; CSP problems show up only in `npm run build && npm run preview`.
- A new runtime dependency means updating the approved list in `tooling/privacy.test.ts` after checking it makes no requests. Code shipped outside the bundled modules (service worker, virtual modules) needs its package in `EXTRA_LICENSED_PACKAGES` in `vite.config.ts`.
- The licence file exists only in production builds; in dev the link leads nowhere.
