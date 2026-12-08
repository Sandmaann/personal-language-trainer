/**
 * Content Security Policy of the production app: everything comes from the app's own origin,
 * nothing inline, no `data:`. Delivered as a <meta> tag because GitHub Pages sets no custom
 * headers, so `frame-ancestors` and reporting are not available (ADR 0006).
 *
 * `connect-src 'self'` until the AI milestone decides how a learner-configured provider is
 * allowed; the policy cannot be widened at runtime.
 */
export const CSP_DIRECTIVES = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'"],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
} as const satisfies Record<string, readonly string[]>;

export const CONTENT_SECURITY_POLICY = Object.entries(CSP_DIRECTIVES)
  .map(([directive, sources]) => [directive, ...sources].join(' '))
  .join('; ');
