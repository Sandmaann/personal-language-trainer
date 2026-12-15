import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { GetSessionQueueOutput } from '../../application/session/get-session-queue';
import type { GetSessionSummaryOutput } from '../../application/session/get-session-summary';
import type { StudyCard } from '../../application/session/get-study-card';
import { findEntryType } from '../../domain/language-module';
import type { SessionStack } from '../../domain/session-queue';
import { normalizeKey } from '../../domain/key-bindings';
import { DEFAULT_SETTINGS_VALUES, showsSummaryPart, type SummaryPart } from '../../domain/settings';
import { ariaKey, KeyHint } from '../cards/KeyHint';
import { RevealCard, shouldIgnoreKey, type RatingResult } from '../cards/RevealCard';
import { Button } from '../components/Button';
import { useKeyBindings } from '../hooks/use-key-bindings';
import { EditEntryDialog } from '../entries/EditEntryDialog';
import { useWatch } from '../hooks/use-watch';
import { useServices } from '../services-context';
import styles from './LearnPage.module.css';
import { waitMinutes } from './wait-minutes';

type View =
  | { kind: 'loading' }
  | { kind: 'card'; card: StudyCard; counts: Counts; stack: SessionStack }
  /** Only learning cards due later today are left. */
  | { kind: 'waiting'; waitMs: number; counts: Counts }
  /** `ended`: the learner stopped; `empty`: nothing was left to study. */
  | { kind: 'summary'; summary: GetSessionSummaryOutput; reason: 'ended' | 'empty' }
  | { kind: 'failed' };

type Counts = GetSessionQueueOutput['counts'];

/**
 * A study session (ADR 0010): the queue is rebuilt after every rating, so leaving or reloading
 * loses nothing. Only the start time lives in the URL.
 */
export function LearnPage() {
  const { t } = useTranslation();
  const services = useServices();
  const keyBindings = useKeyBindings();
  const [searchParams, setSearchParams] = useSearchParams();
  // The session start stays fixed once known; a ref keeps it out of the effect's dependencies.
  const since = useRef(searchParams.get('since') ?? undefined);
  // Router setters change identity with the URL; a ref keeps the effect from running again.
  const setParams = useRef(setSearchParams);
  // After "End session", a load that is still running must not bring the next card back.
  const ended = useRef(false);
  const [view, setView] = useState<View>({ kind: 'loading' });
  // Part of the card key: a card shown again (after Again or an edit) starts at its question.
  const [shown, setShown] = useState(0);
  const [editing, setEditing] = useState(false);
  const [schedulerUnavailable, setSchedulerUnavailable] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  // Rating and undo both change the log and rebuild the queue; running them one at a time keeps
  // either from acting on a card or a `canUndo` that the other is about to replace.
  const busy = useRef(false);
  const exclusive = async (action: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await action();
    } finally {
      busy.current = false;
    }
  };

  const show = useCallback((loaded: Loaded) => {
    if (ended.current) return;
    if (since.current !== loaded.since) {
      since.current = loaded.since;
      setParams.current({ since: loaded.since }, { replace: true });
    }
    setCanUndo(loaded.canUndo);
    setView(loaded.view);
  }, []);
  const fail = () => {
    setView({ kind: 'failed' });
  };
  // Stable, so the waiting view does not restart its timer on every render.
  const reload = useCallback(() => {
    loadNext(services, since.current).then(show, () => {
      setView({ kind: 'failed' });
    });
  }, [services, show]);

  useEffect(() => {
    let active = true;
    loadNext(services, since.current).then(
      (loaded) => {
        if (active) show(loaded);
      },
      () => {
        if (active) setView({ kind: 'failed' });
      },
    );
    return () => {
      active = false;
    };
  }, [services, show]);

  const rate = async (card: StudyCard, result: RatingResult) => {
    const output = await services.rateCard({
      cardId: card.cardId,
      answer: result.answer,
      helpStagesUsed: result.helpStagesUsed,
      answerDurationMs: result.answerDurationMs,
    });
    if (!output.ok && output.error === 'scheduler-unavailable') {
      setSchedulerUnavailable(true);
      return;
    }
    setShown((count) => count + 1);
    show(await loadNext(services, since.current));
  };

  // After an edit the same card shows again with the new content; deleted or suspended
  // entries simply drop out of the rebuilt queue.
  const reloadAfterEdit = (restartCard: boolean) => {
    if (restartCard) setShown((count) => count + 1);
    reload();
  };

  // The undone card shows again from its question; the queue is rebuilt as after a rating.
  const undo = async () => {
    const start = since.current;
    if (start === undefined || ended.current) return;
    setCanUndo(false);
    const output = await services.undoLastRating({ since: start });
    if (!output.ok && output.error === 'scheduler-unavailable') {
      setSchedulerUnavailable(true);
      return;
    }
    setShown((count) => count + 1);
    show(await loadNext(services, start, output.ok ? output.cardId : undefined));
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!canUndo || ended.current || shouldIgnoreKey(event, false)) return;
    if (normalizeKey(event.key) !== keyBindings.undo) return;
    event.preventDefault();
    exclusive(undo).catch(fail);
  });

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const end = () => {
    const start = since.current;
    if (start === undefined) return;
    ended.current = true;
    setCanUndo(false);
    services.getSessionSummary({ since: start }).then((summary) => {
      setView({ kind: 'summary', summary, reason: 'ended' });
    }, fail);
  };

  return (
    <>
      <h1>{t('learn.heading')}</h1>
      {view.kind === 'failed' && <p role="alert">{t('learn.loadFailed')}</p>}
      {schedulerUnavailable && <p role="alert">{t('learn.schedulerUnavailable')}</p>}
      {view.kind === 'card' && (
        <StudyView
          card={view.card}
          counts={view.counts}
          stack={view.stack}
          shown={shown}
          keyBindings={keyBindings}
          disabled={schedulerUnavailable}
          onRate={(result) => {
            const card = view.card;
            exclusive(() => rate(card, result)).catch(fail);
          }}
          onEnd={end}
          onEdit={() => {
            setEditing(true);
          }}
        />
      )}
      {view.kind === 'card' && (
        <EditEntryDialog
          entryId={view.card.entryId}
          open={editing}
          onClose={() => {
            setEditing(false);
          }}
          onSaved={() => {
            setEditing(false);
            reloadAfterEdit(true);
          }}
          onDeleted={() => {
            setEditing(false);
            reloadAfterEdit(false);
          }}
          onSuspendedChange={(suspended) => {
            if (!suspended) return;
            setEditing(false);
            reloadAfterEdit(false);
          }}
        />
      )}
      {view.kind === 'waiting' && (
        <Waiting waitMs={view.waitMs} counts={view.counts} onReady={reload} onEnd={end} />
      )}
      {view.kind === 'summary' && <Summary summary={view.summary} reason={view.reason} />}
      {canUndo && view.kind !== 'loading' && view.kind !== 'failed' && (
        <p className={styles.undo}>
          <Button
            onClick={() => {
              exclusive(undo).catch(fail);
            }}
            aria-keyshortcuts={ariaKey(keyBindings.undo)}
          >
            {t('learn.undo')}
            <KeyHint keyName={keyBindings.undo} />
          </Button>
        </p>
      )}
    </>
  );
}

interface Loaded {
  since: string;
  canUndo: boolean;
  view: View;
}

/**
 * The next card of the queue, or the summary once nothing is left. `preferCardId` (the card
 * just undone) comes first when it is in the queue.
 */
async function loadNext(
  services: ReturnType<typeof useServices>,
  since: string | undefined,
  preferCardId?: string,
): Promise<Loaded> {
  const queue = await services.getSessionQueue(since ? { since } : {});
  const loaded = { since: queue.since, canUndo: queue.canUndo };
  const first = queue.cards.find((queued) => queued.cardId === preferCardId) ?? queue.cards.at(0);
  if (first === undefined) {
    if (queue.waitMs !== undefined) {
      return {
        ...loaded,
        view: { kind: 'waiting', waitMs: queue.waitMs, counts: queue.counts },
      };
    }
    const summary = await services.getSessionSummary({ since: queue.since });
    return { ...loaded, view: { kind: 'summary', summary, reason: 'empty' } };
  }
  const result = await services.getStudyCard({ cardId: first.cardId });
  return {
    ...loaded,
    view: result.ok
      ? { kind: 'card', card: result.card, counts: queue.counts, stack: first.stack }
      : { kind: 'failed' },
  };
}

interface StudyViewProps {
  card: StudyCard;
  counts: Counts;
  stack: SessionStack;
  shown: number;
  keyBindings: ReturnType<typeof useKeyBindings>;
  disabled: boolean;
  onRate: (result: RatingResult) => void;
  onEnd: () => void;
  onEdit: () => void;
}

function StudyView({
  card,
  counts,
  stack,
  shown,
  keyBindings,
  disabled,
  onRate,
  onEnd,
  onEdit,
}: StudyViewProps) {
  const { t } = useTranslation();
  const { languageModule } = useServices();
  const entryType = findEntryType(languageModule, card.entryType);
  const cardType = languageModule.cardTypes.find((type) => type.id === card.cardType);
  if (!entryType || !cardType) return <p role="alert">{t('learn.loadFailed')}</p>;

  return (
    <>
      <StackCounters counts={counts} current={stack} />
      <RevealCard
        // A new key per rating, so a card that comes back starts again at the question.
        key={`${card.cardId}-${String(shown)}`}
        cardType={cardType}
        entryType={entryType}
        fields={card.fields}
        keyBindings={keyBindings}
        {...(disabled ? {} : { onRate })}
      />
      <div className={styles.actions}>
        <Button onClick={onEdit}>{t('entries.edit.open')}</Button>
        <Button onClick={onEnd}>{t('learn.end')}</Button>
      </div>
    </>
  );
}

function Summary({
  summary,
  reason,
}: {
  summary: GetSessionSummaryOutput;
  reason: 'ended' | 'empty';
}) {
  const { t } = useTranslation();
  const { watchSettings } = useServices();
  const watched = useWatch(watchSettings);
  // Until the settings are loaded, every part shows.
  const settings = watched.status === 'ready' ? watched.value : DEFAULT_SETTINGS_VALUES;
  if (summary.ratings === 0 && reason === 'ended') {
    return (
      <section aria-labelledby="learn-summary">
        <h2 id="learn-summary">{t('learn.endedHeading')}</h2>
        <p>{t('learn.endedText')}</p>
        <p>
          <Link to="/">{t('learn.home')}</Link>
        </p>
      </section>
    );
  }
  if (summary.ratings === 0) {
    return (
      <section aria-labelledby="learn-summary">
        <h2 id="learn-summary">{t('learn.nothingHeading')}</h2>
        <p>{t('learn.nothingText')}</p>
        <p>
          <Link to="/entries/new">{t('entries.add')}</Link>
        </p>
      </section>
    );
  }
  const percent = (share: number | null) => Math.round((share ?? 0) * 100);
  const shows = (part: SummaryPart) => showsSummaryPart(settings, part);
  const { firstAnswers } = summary;
  return (
    <section aria-labelledby="learn-summary">
      <h2 id="learn-summary">{t('learn.summaryHeading')}</h2>
      <p>{t('learn.summaryCards', { count: summary.cards })}</p>
      <p>{t('learn.summaryRate', { percent: percent(summary.successRate) })}</p>
      <dl className={styles.facts}>
        {shows('answers') && (
          <div>
            <dt>{t('learn.summary.answers')}</dt>
            <dd>
              {t('learn.summary.answersValue', {
                again: firstAnswers.again,
                hard: firstAnswers.hard,
                good: firstAnswers.good,
                easy: firstAnswers.easy,
                dontKnow: firstAnswers.dontKnow,
              })}
            </dd>
          </div>
        )}
        {shows('help') && (
          <div>
            <dt>{t('learn.summary.help')}</dt>
            <dd>{t('learn.summary.helpValue', { percent: percent(summary.helpShare) })}</dd>
          </div>
        )}
        {shows('time') && (
          <div>
            <dt>{t('learn.summary.time')}</dt>
            <dd>
              {t('learn.summary.timeValue', {
                minutes: Math.max(1, Math.round(summary.durationMs / 60_000)),
                seconds: Math.round((summary.averageAnswerMs ?? 0) / 1000),
              })}
            </dd>
          </div>
        )}
        {shows('stacks') && (
          <div>
            <dt>{t('learn.summary.stacks')}</dt>
            <dd>
              {t('learn.summary.stacksValue', {
                newCards: summary.newCards,
                reviews: summary.reviewCards,
                repeats: summary.repeats,
              })}
            </dd>
          </div>
        )}
      </dl>
      <p>
        <Link to="/">{t('learn.home')}</Link>
      </p>
    </section>
  );
}

const STACKS: readonly SessionStack[] = ['new', 'learning', 'review'];

/** One counter per pile, like Anki; the pile of the card on screen is marked. */
function StackCounters({ counts, current }: { counts: Counts; current?: SessionStack }) {
  const { t } = useTranslation();
  return (
    <ul className={styles.counters} aria-label={t('learn.stacks.label')} aria-live="polite">
      {STACKS.map((stack) => (
        <li
          key={stack}
          className={[styles.counter, styles[stack], stack === current ? styles.current : '']
            .filter(Boolean)
            .join(' ')}
          aria-current={stack === current ? 'true' : undefined}
        >
          {t(`learn.stacks.${stack}`, { count: counts[stack] })}
        </li>
      ))}
    </ul>
  );
}

/** Only learning cards due later are left: say when the next one comes, then show it. */
function Waiting({
  waitMs,
  counts,
  onReady,
  onEnd,
}: {
  waitMs: number;
  counts: Counts;
  onReady: () => void;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const [left, setLeft] = useState(waitMs);

  useEffect(() => {
    const start = Date.now();
    const ready = window.setTimeout(onReady, waitMs);
    const tick = window.setInterval(() => {
      setLeft(Math.max(0, waitMs - (Date.now() - start)));
    }, 30_000);
    return () => {
      window.clearTimeout(ready);
      window.clearInterval(tick);
    };
  }, [waitMs, onReady]);

  return (
    <>
      <StackCounters counts={counts} />
      <p role="status">{t('learn.waiting', { count: waitMinutes(left) })}</p>
      <div className={styles.actions}>
        <Button onClick={onEnd}>{t('learn.end')}</Button>
      </div>
    </>
  );
}
