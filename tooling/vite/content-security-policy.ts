import type { Plugin } from 'vite';

/**
 * Adds the policy as the first element of <head> in production builds. The dev server is left
 * alone: its hot reload needs inline scripts.
 */
export function contentSecurityPolicy(policy: string): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}
