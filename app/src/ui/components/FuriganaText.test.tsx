import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RubySegment } from '../../domain/language-extensions';
import { ServicesProvider } from '../services-context';
import { createTestServices } from '../testing/services';
import { FuriganaText } from './FuriganaText';

/**
 * Stand-in for a module parser: `base[reading]` after letters becomes ruby. The UI may not import
 * modules; the real Japanese parser has its own tests in modules/ja.
 */
function parseBrackets(text: string): RubySegment[] {
  const match = /^(.*?)(\p{L}+)\[(\p{L}+)\](.*)$/u.exec(text);
  if (!match) return text ? [{ kind: 'text', text }] : [];
  const [, before = '', base = '', reading = '', after = ''] = match;
  return [
    ...(before ? [{ kind: 'text' as const, text: before }] : []),
    { kind: 'ruby', base, reading },
    ...parseBrackets(after),
  ];
}

function renderText(text: string, showFurigana: boolean, parse = parseBrackets) {
  return render(
    <ServicesProvider services={{ ...createTestServices(), parseRubyText: parse }}>
      <p>
        <FuriganaText text={text} showFurigana={showFurigana} />
      </p>
    </ServicesProvider>,
  );
}

describe('FuriganaText', () => {
  it('renders readings as ruby inside Japanese text', () => {
    const { container } = renderText('漢字[かんじ]を', true);

    const ruby = container.querySelector('ruby');
    expect(ruby?.firstChild?.textContent).toBe('漢字');
    expect(ruby?.querySelector('rt')?.textContent).toBe('かんじ');
    expect(ruby?.querySelectorAll('rp')).toHaveLength(2);
    expect(ruby?.closest('[lang]')).toHaveAttribute('lang', 'ja');
    expect(container.querySelector('p')?.textContent).toBe('漢字(かんじ)を');
  });

  it('shows readings when asked to', () => {
    const { container } = renderText('漢字[かんじ]', true);

    expect(container.querySelector('rt')).not.toHaveAttribute('aria-hidden');
    expect(container.querySelector('ruby')?.parentElement?.className).toBe('');
  });

  it('hides readings but keeps them in the layout', () => {
    const { container } = renderText('漢字[かんじ]', false);

    const rt = container.querySelector('rt');
    expect(rt).toHaveAttribute('aria-hidden', 'true');
    expect(rt?.textContent).toBe('かんじ');
    expect(container.querySelector('ruby')?.parentElement?.className).not.toBe('');
    expect(container.querySelector('ruby')?.firstChild?.textContent).toBe('漢字');
  });

  it('shows text the parser keeps as plain text unchanged', () => {
    const { container } = renderText('[かんじ]', true);

    expect(container.querySelector('ruby')).toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('[かんじ]');
  });

  it('renders markup in the text as text, never as HTML', () => {
    const { container } = renderText('<b>x</b>bold[y]<img src=x onerror=alert(1)>', true);

    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('p')?.textContent).toContain('<b>x</b>');
  });

  it('renders nothing for empty text', () => {
    const { container } = renderText('', true);

    expect(container.querySelector('p')?.textContent).toBe('');
  });
});
