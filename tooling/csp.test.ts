// @vitest-environment node
import { readFileSync } from 'node:fs';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY, CSP_DIRECTIVES } from '../csp.config.ts';
import viteConfig from '../vite.config.ts';
import { contentSecurityPolicy } from './vite/content-security-policy.ts';

const FETCH_DIRECTIVES = [
  'default-src',
  'script-src',
  'style-src',
  'img-src',
  'font-src',
  'connect-src',
  'manifest-src',
  'worker-src',
  'object-src',
] as const;

const directives: Record<string, readonly string[]> = CSP_DIRECTIVES;

describe('content security policy', () => {
  it.each(FETCH_DIRECTIVES)('loads %s only from the app itself', (directive) => {
    const sources = directives[directive] ?? [];
    expect(sources.length).toBeGreaterThan(0);
    for (const source of sources) {
      expect(["'self'", "'none'"]).toContain(source);
    }
  });

  it('connects to the app origin only', () => {
    expect(CSP_DIRECTIVES['connect-src']).toEqual(["'self'"]);
  });

  it('allows nothing inline, no eval and no data: URLs', () => {
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/unsafe-|data:|blob:|\*|https?:/);
  });

  it('restricts base URL and form targets', () => {
    expect(CSP_DIRECTIVES['base-uri']).toEqual(["'self'"]);
    expect(CSP_DIRECTIVES['form-action']).toEqual(["'self'"]);
  });

  it('serialises every directive', () => {
    expect(CONTENT_SECURITY_POLICY.split('; ')).toHaveLength(Object.keys(CSP_DIRECTIVES).length);
    expect(CONTENT_SECURITY_POLICY).toContain("connect-src 'self'");
  });
});

describe('code under the policy', () => {
  it('keeps zod from probing eval, before any schema is created', () => {
    const config = readFileSync(
      new URL('../app/src/adapters/system/zod-config.ts', import.meta.url),
      'utf8',
    );
    const main = readFileSync(new URL('../app/src/main.tsx', import.meta.url), 'utf8');
    const firstImport = main.split('\n').find((line) => line.startsWith('import '));

    expect(config).toContain('z.config({ jitless: true })');
    expect(firstImport).toBe("import './adapters/system/zod-config';");
  });
});

describe('content security policy plugin', () => {
  const plugin = contentSecurityPolicy('default-src test');

  it('runs in production builds only', () => {
    expect(plugin.apply).toBe('build');
  });

  it('adds the policy as the first element of <head>', () => {
    const transform = plugin.transformIndexHtml as () => HtmlTagDescriptor[];
    expect(transform()).toEqual([
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: 'default-src test' },
        injectTo: 'head-prepend',
      },
    ]);
  });

  it('is part of the build with the configured policy', () => {
    const plugins = (viteConfig.plugins ?? []).flat() as Plugin[];
    const configured = plugins.find((candidate) => candidate.name === 'content-security-policy');
    const transform = configured?.transformIndexHtml as (() => HtmlTagDescriptor[]) | undefined;
    expect(transform?.()[0]?.attrs?.['content']).toBe(CONTENT_SECURITY_POLICY);
  });
});
