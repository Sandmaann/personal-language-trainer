import { z } from 'zod';
import type { Card } from '../../domain/card';
import { chosenCardTypes } from '../../domain/card-type-rules';
import { isDeletedEntry } from '../../domain/entry';
import { entryProgress } from '../../domain/entry-progress';
import type { LanguageModule } from '../../domain/language-module';
import { timestampSchema, uuidSchema } from '../../domain/record';
import type { ReviewEvent } from '../../domain/review-event';
import {
  matchesLog,
  rebuildCardState,
  type CardState,
  type Scheduler,
} from '../../domain/scheduling';
import { DEFAULT_SETTINGS_VALUES, hardCountsAsKnown } from '../../domain/settings';
import { studyDayAt } from '../../domain/study-day';
import { loadedScheduler } from '../reviews/loaded-scheduler';
import type { SessionDependencies } from '../session/dependencies';

export type EntryProgressDependencies = Pick<
  SessionDependencies,
  | 'entryRepository'
  | 'cardRepository'
  | 'cardStateRepository'
  | 'reviewLog'
  | 'settingsRepository'
  | 'clock'
  | 'userId'
> & {
  /** Rebuilds a cached state that is missing or out of date (ADR 0009). */
  scheduler: Promise<Scheduler>;
  languageModule: Pick<LanguageModule, 'cardTypes'>;
};

export const getEntryProgressInputSchema = z.object({ entryId: z.string() }).strict();
export type GetEntryProgressInput = z.input<typeof getEntryProgressInputSchema>;

const progressValuesSchema = z.object({
  status: z.enum(['new', 'learning', 'learned']),
  reviews: z.number().int().nonnegative(),
  successRate: z.number().min(0).max(1).nullable(),
  nextDue: timestampSchema.nullable(),
  dueToday: z.boolean(),
});

export const entryProgressSchema = progressValuesSchema.extend({
  /** Per card type in module order; suspended directions included. */
  cards: z.array(
    progressValuesSchema.extend({
      cardId: uuidSchema,
      cardType: z.string(),
      suspended: z.boolean(),
    }),
  ),
});
export type EntryProgressView = z.infer<typeof entryProgressSchema>;

export const getEntryProgressOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), progress: entryProgressSchema }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
]);
export type GetEntryProgressOutput = z.infer<typeof getEntryProgressOutputSchema>;

/** Progress of one entry, computed from its cards and log on every call (SPEC §6). */
export async function getEntryProgress(
  dependencies: EntryProgressDependencies,
  input: GetEntryProgressInput,
): Promise<GetEntryProgressOutput> {
  const { entryId } = getEntryProgressInputSchema.parse(input);
  const valid = uuidSchema.safeParse(entryId);
  const entry = valid.success ? await dependencies.entryRepository.get(valid.data) : undefined;
  if (!entry || isDeletedEntry(entry)) {
    return getEntryProgressOutputSchema.parse({ ok: false, error: 'not-found' });
  }

  const { clock } = dependencies;
  const now = clock.now();
  const [cards, settings] = await Promise.all([
    dependencies.cardRepository.listByEntry(entry.id),
    dependencies.settingsRepository.get(dependencies.userId),
  ]);
  const order = chosenCardTypes(
    dependencies.languageModule,
    entry.entryType,
    cards.map((card) => card.cardType),
  );
  const sorted = cards.toSorted((a, b) => order.indexOf(a.cardType) - order.indexOf(b.cardType));
  const loaded = await Promise.all(sorted.map((card) => loadCard(dependencies, card)));

  return getEntryProgressOutputSchema.parse({
    ok: true,
    progress: entryProgress({
      cards: sorted,
      states: loaded.flatMap(({ state }) => (state ? [state] : [])),
      events: loaded.flatMap(({ events }) => events),
      studyDay: studyDayAt(now, clock.utcOffsetMinutes(now)),
      hardCountsAsKnown: hardCountsAsKnown(settings ?? DEFAULT_SETTINGS_VALUES),
    }),
  });
}

/**
 * The card's log and current state. Without the scheduler, an outdated cached state is still
 * better than none; nothing is written back, since showing progress must not change data.
 */
async function loadCard(
  dependencies: EntryProgressDependencies,
  card: Card,
): Promise<{ state: CardState | undefined; events: ReviewEvent[] }> {
  const [cached, events] = await Promise.all([
    dependencies.cardStateRepository.get(card.id),
    dependencies.reviewLog.listByCard(card.id),
  ]);
  if (matchesLog(cached, events)) return { state: cached, events };
  const scheduler = await loadedScheduler(dependencies.scheduler);
  return { state: scheduler ? rebuildCardState(scheduler, card, events) : cached, events };
}
