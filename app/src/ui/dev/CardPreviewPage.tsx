import { useState } from 'react';
import { z } from 'zod';
import { cardTypesForEntryType, findEntryType } from '../../domain/language-module';
import { RevealCard, type RatingResult } from '../cards/RevealCard';
import { Button } from '../components/Button';
import { useKeyBindings } from '../hooks/use-key-bindings';
import { useServices } from '../services-context';
import samples from '../../../../testdata/ja-sample-entries.json';
import styles from './ComponentOverviewPage.module.css';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** "in 10 minutes", "in 4 days": enough to judge the scheduling at a glance. */
function describeInterval(from: number, to: number): string {
  const ms = to - from;
  if (ms < DAY_MS) return `in ${String(Math.round(ms / MINUTE_MS))} minutes`;
  return `in ${String(Math.round(ms / DAY_MS))} days`;
}

/** Stand-in card ID per sample card; FSRS fuzz depends on it. */
function sampleCardId(index: number): string {
  return `00000000-0000-4000-8000-${index.toString().padStart(12, '0')}`;
}

type Rated = RatingResult & { next: string };

const samplesSchema = z.object({
  entries: z.array(z.object({ entryType: z.string(), fields: z.record(z.string(), z.string()) })),
});

/**
 * Development only: every card of the sample entries, so reveal stages and rating can be tried
 * before entries can be created (#13) and before a study session exists (M3). Nothing is
 * stored: the page only shows the due date FSRS would compute for a new card.
 */
export function CardPreviewPage() {
  const { languageModule, scheduler } = useServices();
  const keyBindings = useKeyBindings();
  const [index, setIndex] = useState(0);
  const [helpUsed, setHelpUsed] = useState<number | undefined>(undefined);
  const [rated, setRated] = useState<Rated | undefined>(undefined);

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
    setRated(undefined);
  };

  const preview = async (result: RatingResult) => {
    const ratedIndex = index;
    const now = new Date().toISOString();
    try {
      const fsrs = await scheduler;
      const rating = result.answer === 'dont-know' ? 'again' : result.answer;
      const next = fsrs.applyRating(fsrs.initialState(sampleCardId(ratedIndex), now), rating, now);
      setRated({
        ...result,
        next: `${next.due} (${describeInterval(Date.parse(now), Date.parse(next.due))})`,
      });
    } catch {
      setRated({ ...result, next: 'Scheduling is not available.' });
    }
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
        onRate={(result) => {
          void preview(result);
        }}
      />
      <p aria-live="polite">
        {helpUsed === undefined ? 'Not flipped yet.' : `Help stages used: ${String(helpUsed)}`}
      </p>
      {rated && (
        <p aria-live="polite">
          Rated {rated.answer} after {(rated.answerDurationMs / 1000).toFixed(1)} s. Next due as a
          new card: {rated.next}
        </p>
      )}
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
