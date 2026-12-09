import { useState } from 'react';
import { z } from 'zod';
import { cardTypesForEntryType, findEntryType } from '../../domain/language-module';
import { RevealCard } from '../cards/RevealCard';
import { Button } from '../components/Button';
import { useKeyBindings } from '../hooks/use-key-bindings';
import { useServices } from '../services-context';
import samples from '../../../../testdata/ja-sample-entries.json';
import styles from './ComponentOverviewPage.module.css';

const samplesSchema = z.object({
  entries: z.array(z.object({ entryType: z.string(), fields: z.record(z.string(), z.string()) })),
});

/**
 * Development only: every card of the sample entries, so reveal stages can be tried before
 * entries can be created (#13) and before a study session exists (M3).
 */
export function CardPreviewPage() {
  const { languageModule } = useServices();
  const keyBindings = useKeyBindings();
  const [index, setIndex] = useState(0);
  const [helpUsed, setHelpUsed] = useState<number | undefined>(undefined);

  const cards = samplesSchema.parse(samples).entries.flatMap((entry) => {
    const entryType = findEntryType(languageModule, entry.entryType);
    if (!entryType) return [];
    return cardTypesForEntryType(languageModule, entry.entryType).map((cardType) => ({
      entryType,
      cardType,
      fields: entry.fields,
    }));
  });
  const card = cards[index % cards.length];
  if (!card) {
    return (
      <>
        <h1>Cards</h1>
        <p>No sample cards for language &quot;{languageModule.language}&quot;.</p>
      </>
    );
  }

  const go = (step: number) => {
    setIndex((current) => (current + step + cards.length) % cards.length);
    setHelpUsed(undefined);
  };

  return (
    <>
      <h1>Cards</h1>
      <p className={styles.muted}>
        Card {(index % cards.length) + 1} of {cards.length}: {card.cardType.id}
      </p>
      <RevealCard
        key={index}
        cardType={card.cardType}
        entryType={card.entryType}
        fields={card.fields}
        keyBindings={keyBindings}
        onFlip={(result) => {
          setHelpUsed(result.helpStagesUsed);
        }}
      />
      <p aria-live="polite">
        {helpUsed === undefined ? 'Not flipped yet.' : `Help stages used: ${String(helpUsed)}`}
      </p>
      <div className={styles.row}>
        <Button
          onClick={() => {
            go(-1);
          }}
        >
          Previous card
        </Button>
        <Button
          onClick={() => {
            go(1);
          }}
        >
          Next card
        </Button>
      </div>
    </>
  );
}
