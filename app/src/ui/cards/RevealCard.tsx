import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  canRevealFurigana,
  canRevealHelp,
  flip,
  helpStagesUsed,
  INITIAL_REVEAL_STATE,
  nextExtraIndex,
  planReveal,
  revealExtra,
  revealFurigana,
  revealHelp,
  revealNextExtra,
  visibleFields,
  type RevealPlan,
  type RevealState,
} from '../../domain/card-reveal';
import type { RateCardInput } from '../../application/reviews/rate-card';
import type { Entry } from '../../domain/entry';
import { hasRubyReading } from '../../domain/language-extensions';
import { actionForKey, type KeyAction, type KeyBindings } from '../../domain/key-bindings';
import type { CardType, EntryType } from '../../domain/language-module';
import { allowedRatings } from '../../domain/scheduling';
import { Button } from '../components/Button';
import { FuriganaText } from '../components/FuriganaText';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';
import { ariaKey, KeyHint } from './KeyHint';
import styles from './RevealCard.module.css';

const EXTRA_ACTIONS = ['extra1', 'extra2', 'extra3'] as const satisfies readonly KeyAction[];

export type RatingAnswer = RateCardInput['answer'];

/** Rating buttons in SPEC §9 order; "don't know" counts as Again and is always allowed. */
const RATING_ACTIONS = [
  { answer: 'again', action: 'rateAgain', label: 'card.again' },
  { answer: 'hard', action: 'rateHard', label: 'card.hard' },
  { answer: 'good', action: 'rateGood', label: 'card.good' },
  { answer: 'easy', action: 'rateEasy', label: 'card.easy' },
  { answer: 'dont-know', action: 'dontKnow', label: 'card.dontKnow' },
] as const satisfies readonly { answer: RatingAnswer; action: KeyAction; label: string }[];

export interface RatingResult {
  answer: RatingAnswer;
  helpStagesUsed: number;
  /** From showing the card to rating it. */
  answerDurationMs: number;
}

export interface RevealCardProps {
  cardType: CardType;
  entryType: EntryType;
  fields: Entry['fields'];
  keyBindings: KeyBindings;
  /** Called once when the card is flipped. */
  onFlip?: (result: { helpStagesUsed: number }) => void;
  /** Shows the rating after flipping; called once, the card is done afterwards. */
  onRate?: (result: RatingResult) => void;
}

/**
 * A card revealed step by step (SPEC §8, variant 1): question, help stages one at a time,
 * flip to the answer, then extras one by one. Every action works by touch and by keyboard.
 */
export function RevealCard({
  cardType,
  entryType,
  fields,
  keyBindings,
  onFlip,
  onRate,
}: RevealCardProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const { parseRubyText } = useServices();
  const plan = useMemo(
    () => planReveal(cardType, entryType, fields, hasRubyReading(parseRubyText)),
    [cardType, entryType, fields, parseRubyText],
  );
  const [state, setState] = useState<RevealState>(INITIAL_REVEAL_STATE);
  const [rated, setRated] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const shownAt = useRef(0);
  const allowed = allowedRatings(helpStagesUsed(state));
  const canRate = (answer: RatingAnswer) =>
    onRate !== undefined &&
    state.flipped &&
    !rated &&
    (answer === 'dont-know' || allowed.includes(answer));

  const rate = (answer: RatingAnswer) => {
    if (!onRate || !canRate(answer)) return;
    setRated(true);
    onRate({
      answer,
      helpStagesUsed: helpStagesUsed(state),
      answerDurationMs: Math.max(0, Math.round(Date.now() - shownAt.current)),
    });
  };

  const doFlip = () => {
    if (state.flipped) return;
    setState(flip(state));
    onFlip?.({ helpStagesUsed: helpStagesUsed(state) });
    // The help and flip buttons disappear; keep the focus on the card instead of the page.
    cardRef.current?.focus();
  };

  const runAction = (action: KeyAction): boolean => {
    if (action === 'nextStage') {
      setState(state.flipped ? revealNextExtra(plan, state) : revealHelp(plan, state));
      return true;
    }
    if (action === 'flip') {
      doFlip();
      return true;
    }
    if (action === 'furigana') {
      setState(revealFurigana(plan, state));
      return true;
    }
    const rating = RATING_ACTIONS.find((entry) => entry.action === action);
    if (rating) {
      if (!onRate) return false;
      rate(rating.answer);
      return true;
    }
    const extra = (EXTRA_ACTIONS as readonly KeyAction[]).indexOf(action);
    if (extra === -1) return false;
    setState(revealExtra(plan, state, extra));
    return true;
  };

  // An effect event sees the latest state without re-registering the listener on every change.
  const isInsideCard = (target: EventTarget | null) =>
    target instanceof Node && (cardRef.current?.contains(target) ?? false);

  // Inside the card its keys win, also over a focused card button (buttons are for touch).
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (shouldIgnoreKey(event, isInsideCard(event.target))) return;
    const action = actionForKey(keyBindings, event.key);
    if (action && runAction(action)) event.preventDefault();
  });

  // A focused button activates on Space when the key is released; the card has handled it already.
  const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
    if (isInsideCard(event.target) && actionForKey(keyBindings, event.key)) {
      event.preventDefault();
    }
  });

  useEffect(() => {
    // A new card takes the focus, so Enter flips it instead of pressing the button clicked last.
    cardRef.current?.focus();
    shownAt.current = Date.now();
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const fieldLabels = new Map(entryType.fields.map((field) => [field.id, field]));
  const questionFields = new Set(plan.question.fields.map((shown) => shown.field));
  const nextHelp = plan.help[state.helpRevealed];

  return (
    <section ref={cardRef} tabIndex={-1} className={styles.card} aria-label={label(cardType.label)}>
      <div className={styles.fields} aria-live="polite">
        {visibleFields(plan, state).map((shown) => {
          const definition = fieldLabels.get(shown.field);
          const text = fields[shown.field] ?? '';
          if (!definition || text.trim() === '') return null;
          const isQuestion = questionFields.has(shown.field);
          return (
            <div key={shown.field} className={isQuestion ? styles.question : styles.field}>
              {!isQuestion && <p className={styles.caption}>{label(definition.label)}</p>}
              <p className={styles.value}>
                {definition.language === 'target' ? (
                  <FuriganaText text={text} showFurigana={shown.furigana} />
                ) : (
                  text
                )}
              </p>
            </div>
          );
        })}
      </div>

      {state.flipped && onRate && (
        <div className={styles.rating} role="group" aria-label={t('card.rate')}>
          {RATING_ACTIONS.map(({ answer, action, label: ratingLabel }) => (
            <Button
              key={answer}
              variant={answer === 'good' ? 'primary' : 'secondary'}
              onClick={() => {
                rate(answer);
              }}
              disabled={!canRate(answer)}
              aria-keyshortcuts={ariaKey(keyBindings[action])}
            >
              {t(ratingLabel)}
              <KeyHint keyName={keyBindings[action]} />
            </Button>
          ))}
          {!rated && helpStagesUsed(state) > 0 && (
            <p className={styles.note}>{t('card.helpLimit')}</p>
          )}
        </div>
      )}

      <div className={styles.actions}>
        {state.flipped ? (
          <ExtraButtons plan={plan} state={state} keyBindings={keyBindings} onReveal={setState} />
        ) : (
          <>
            <Button
              onClick={() => {
                setState(revealHelp(plan, state));
              }}
              disabled={!canRevealHelp(plan, state)}
              aria-keyshortcuts={ariaKey(keyBindings.nextStage)}
            >
              {nextHelp?.label
                ? t('card.helpNamed', { label: label(nextHelp.label) })
                : t('card.help')}
              <KeyHint keyName={keyBindings.nextStage} />
            </Button>
            {canRevealFurigana(plan, state) && (
              <Button
                onClick={() => {
                  setState(revealFurigana(plan, state));
                }}
                aria-keyshortcuts={ariaKey(keyBindings.furigana)}
              >
                {t('card.furigana')}
                <KeyHint keyName={keyBindings.furigana} />
              </Button>
            )}
            <Button
              variant="primary"
              onClick={doFlip}
              aria-keyshortcuts={ariaKey(keyBindings.flip)}
            >
              {t('card.flip')}
              <KeyHint keyName={keyBindings.flip} />
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

interface ExtraButtonsProps {
  plan: RevealPlan;
  state: RevealState;
  keyBindings: KeyBindings;
  onReveal: (state: RevealState) => void;
}

function ExtraButtons({ plan, state, keyBindings, onReveal }: ExtraButtonsProps) {
  const label = useModuleLabel();
  const next = nextExtraIndex(plan, state);

  return plan.extras.map((stage, index) => {
    const action = EXTRA_ACTIONS[index];
    if (state.extrasRevealed.includes(index)) return null;
    // Space reveals the next extra, so the next one shows Space as well.
    const keys = [
      action && keyBindings[action],
      index === next ? keyBindings.nextStage : undefined,
    ].filter((key): key is string => key !== undefined);
    return (
      <Button
        key={index}
        onClick={() => {
          onReveal(revealExtra(plan, state, index));
        }}
        aria-keyshortcuts={keys.map(ariaKey).join(' ') || undefined}
      >
        {/* The schema requires a label on every extra. */}
        {label(stage.label ?? { en: '' })}
        {keys.map((key) => (
          <KeyHint key={key} keyName={key} />
        ))}
      </Button>
    );
  });
}

/** Typing, browser shortcuts and a focused button outside the card keep their keys. */
export function shouldIgnoreKey(event: KeyboardEvent, insideCard: boolean): boolean {
  if (event.defaultPrevented || event.repeat) return true;
  if (event.ctrlKey || event.altKey || event.metaKey) return true;
  // An open dialog (e.g. editing the entry) owns the keyboard; the card waits behind it.
  if (document.querySelector('dialog[open]')) return true;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
    return true;
  }
  const activatesTarget = event.key === 'Enter' || event.key === ' ';
  return !insideCard && activatesTarget && ['BUTTON', 'A'].includes(target.tagName);
}
