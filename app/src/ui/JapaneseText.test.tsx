import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JapaneseText } from './JapaneseText';

describe('JapaneseText', () => {
  it('marks its text as Japanese', () => {
    render(
      <p lang="de">
        Wort: <JapaneseText>水</JapaneseText>
      </p>,
    );

    expect(screen.getByText('水')).toHaveAttribute('lang', 'ja');
  });

  it('keeps nested content such as ruby annotations', () => {
    render(
      <JapaneseText>
        <ruby>
          食<rt>た</rt>
        </ruby>
        べる
      </JapaneseText>,
    );

    expect(screen.getByText('た').closest('[lang]')).toHaveAttribute('lang', 'ja');
  });
});
