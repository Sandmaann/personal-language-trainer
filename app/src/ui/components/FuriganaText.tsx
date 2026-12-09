import { Fragment } from 'react';
import { JapaneseText } from '../JapaneseText';
import { useServices } from '../services-context';
import styles from './FuriganaText.module.css';

interface FuriganaTextProps {
  /** Text in the module's notation, e.g. furigana `漢字[かんじ]` (SPEC §7). */
  text: string;
  /** Hidden readings stay in the layout but are invisible and not read aloud. */
  showFurigana: boolean;
}

/**
 * Renders text with readings as `<ruby>`, built from React elements only, never from HTML.
 * Invalid notation comes back from the parser as plain text.
 */
export function FuriganaText({ text, showFurigana }: FuriganaTextProps) {
  const { parseRubyText } = useServices();
  const segments = parseRubyText(text);

  return (
    <JapaneseText>
      <span className={showFurigana ? undefined : styles.hidden}>
        {segments.map((segment, index) =>
          segment.kind === 'text' ? (
            <Fragment key={index}>{segment.text}</Fragment>
          ) : (
            <ruby key={index}>
              {segment.base}
              <rp>(</rp>
              <rt aria-hidden={showFurigana ? undefined : true}>{segment.reading}</rt>
              <rp>)</rp>
            </ruby>
          ),
        )}
      </span>
    </JapaneseText>
  );
}
