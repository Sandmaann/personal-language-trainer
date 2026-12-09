import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  canRevealHelp,
  flip,
  helpStagesUsed,
  INITIAL_REVEAL_STATE,
  nextExtraIndex,
  planReveal,
  revealExtra,
  revealHelp,
  revealNextExtra,
  visibleFields,
  type RevealPlan,
  type RevealState,
} from '../../domain/card-reveal';
import type { Entry } from '../../domain/entry';
import { hasRubyReading } from '../../domain/language-extensions';
import { actionForKey, type KeyAction, type KeyBindings } from '../../domain/key-bindings';
import type { CardType, EntryType } from '../../domain/language-module';
import { Button } from '../components/Button';
import { FuriganaText } from '../components/FuriganaText';
import { useModuleLabel } from '../module-label';
import { useServices } from '../services-context';
import { ariaKey, KeyHint } from './KeyHint';
import styles from './RevealCard.module.css';

const EXTRA_ACTIONS = ['extra1', 'extra2', 'extra3'] as const satisfies readonly KeyAction[];

export interface RevealCardProps {
  cardType: CardType;
  entryType: EntryType;
  fields: Entry['fields'];
  keyBindings: KeyBindings;
  /** Called once when the card is flipped; #11 starts the rating from here. */
  onFlip?: (result: { helpStagesUsed: number }) => void;
}

/**
 * A card revealed step by step (SPEC §8, variant 1): question, help stages one at a time,
 * flip to the answer, then extras one by one. Every action works by touch and by keyboard.
 */
export function RevealCard({ cardType, entryType, fields, keyBindings, onFlip }: RevealCardProps) {
  const { t } = useTranslation();
  const label = useModuleLabel();
  const { parseRubyText } = useServices();
  const plan = useMemo(
    () => planReveal(cardType, fields, hasRubyReading(parseRubyText)),
    [cardType, fields, parseRubyText],
  );
  const [state, setState] = useState<RevealState>(INITIAL_REVEAL_STATE);
  const cardRef = useRef<HTMLElement>(null);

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
    const extra = (EXTRA_ACTIONS as readonly KeyAction[]).indexOf(action);
    if (extra === -1) return false;
    setState(revealExtra(plan, state, extra));
    return true;
  };

  // An effect event sees the latest state without re-registering the listener on every change.
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (shouldIgnore(event)) return;
    const action = actionForKey(keyBindings, event.key);
    if (action && runAction(action)) event.preventDefault();
  });

  useEffect(() => {
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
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
        {stage.label ? label(stage.label) : index + 1}
        {keys.map((key) => (
          <KeyHint key={key} keyName={key} />
        ))}
      </Button>
    );
  });
}

/** Typing, shortcuts of the browser and a focused button handle their own keys. */
function shouldIgnore(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.repeat) return true;
  if (event.ctrlKey || event.altKey || event.metaKey) return true;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
    return true;
  }
  return target.tagName === 'BUTTON' && (event.key === 'Enter' || event.key === ' ');
}
