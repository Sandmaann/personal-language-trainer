import type { ReactNode } from 'react';

/**
 * Wraps Japanese text in `lang="ja"`, so browsers pick Japanese glyphs and screen readers a
 * Japanese voice (SPEC §12). Use it for every piece of Japanese from data.
 */
export function JapaneseText({ children }: { children: ReactNode }) {
  return <span lang="ja">{children}</span>;
}
