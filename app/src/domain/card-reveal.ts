import type { Entry } from './entry';
import type { CardType, EntryType, Stage } from './language-module';

/** The stages of one card that show something for its entry, in reveal order. */
export interface RevealPlan {
  question: Stage;
  help: readonly Stage[];
  answer: Stage;
  extras: readonly Stage[];
  /** Fields that may carry furigana and whose text has readings. */
  readingFields: readonly string[];
}

export interface RevealState {
  /** Help stages revealed before flipping; the count recorded for the rating. */
  helpRevealed: number;
  flipped: boolean;
  /** Indexes into `RevealPlan.extras`, in the order they were revealed. */
  extrasRevealed: readonly number[];
  /** Furigana shown on request before flipping (SPEC §7); counts as one help stage. */
  furiganaRevealed: boolean;
}

export interface VisibleField {
  field: string;
  furigana: boolean;
}

export const INITIAL_REVEAL_STATE: RevealState = {
  helpRevealed: 0,
  flipped: false,
  extrasRevealed: [],
  furiganaRevealed: false,
};

/**
 * Drops help and extra stages that would add nothing: empty fields, or furigana for text
 * without readings. `hasReading` comes from the language module, so the core stays neutral.
 */
export function planReveal(
  cardType: CardType,
  entryType: EntryType,
  fields: Entry['fields'],
  hasReading: (text: string) => boolean,
): RevealPlan {
  const question = cardType.stages.find((stage) => stage.kind === 'question');
  const answer = cardType.stages.find((stage) => stage.kind === 'answer');
  if (!question || !answer) {
    throw new Error(`Card type "${cardType.id}" needs a question and an answer`);
  }

  const help: Stage[] = [];
  let visible = accumulate([], [question]);
  for (const stage of cardType.stages.filter((candidate) => candidate.kind === 'help')) {
    if (addsSomething(stage, visible, fields, hasReading)) {
      help.push(stage);
      visible = accumulate(visible, [stage]);
    }
  }

  const readingFields = entryType.fields
    .filter((field) => field.furigana && hasReading(fields[field.id]?.trim() ?? ''))
    .map((field) => field.id);
  const flippedView = withFurigana(accumulate(visible, [answer]), readingFields);
  const extras = cardType.stages.filter(
    (stage) => stage.kind === 'extra' && addsSomething(stage, flippedView, fields, hasReading),
  );

  return { question, help, answer, extras, readingFields };
}

export function canRevealHelp(plan: RevealPlan, state: RevealState): boolean {
  return !state.flipped && state.helpRevealed < plan.help.length;
}

export function revealHelp(plan: RevealPlan, state: RevealState): RevealState {
  return canRevealHelp(plan, state) ? { ...state, helpRevealed: state.helpRevealed + 1 } : state;
}

/**
 * True while a visible field has readings that are still hidden. After flipping or showing
 * furigana, all readings are visible, so this is false then.
 */
export function canRevealFurigana(plan: RevealPlan, state: RevealState): boolean {
  return visibleFields(plan, state).some(
    (shown) => !shown.furigana && plan.readingFields.includes(shown.field),
  );
}

export function revealFurigana(plan: RevealPlan, state: RevealState): RevealState {
  return canRevealFurigana(plan, state) ? { ...state, furiganaRevealed: true } : state;
}

export function flip(state: RevealState): RevealState {
  return state.flipped ? state : { ...state, flipped: true };
}

export function revealExtra(plan: RevealPlan, state: RevealState, index: number): RevealState {
  const available =
    state.flipped &&
    index >= 0 &&
    index < plan.extras.length &&
    !state.extrasRevealed.includes(index);
  return available ? { ...state, extrasRevealed: [...state.extrasRevealed, index] } : state;
}

/** The first extra not yet revealed, or undefined when all are shown. */
export function nextExtraIndex(plan: RevealPlan, state: RevealState): number | undefined {
  const index = plan.extras.findIndex((_, candidate) => !state.extrasRevealed.includes(candidate));
  return index === -1 ? undefined : index;
}

export function revealNextExtra(plan: RevealPlan, state: RevealState): RevealState {
  // revealExtra ignores an index out of range, which covers "none left".
  return revealExtra(plan, state, nextExtraIndex(plan, state) ?? -1);
}

export function helpStagesUsed(state: RevealState): number {
  return state.helpRevealed + (state.furiganaRevealed ? 1 : 0);
}

/**
 * Fields to show, each once, in the order they first appear. Furigana are on as soon as one
 * revealed stage shows them, after "show furigana" and after flipping. Flipping shows all help
 * stages too; only those revealed before count as used.
 */
export function visibleFields(plan: RevealPlan, state: RevealState): VisibleField[] {
  const stages = [
    plan.question,
    ...plan.help.slice(0, state.flipped ? undefined : state.helpRevealed),
  ];
  if (state.flipped) {
    stages.push(plan.answer);
    plan.extras.forEach((stage, index) => {
      if (state.extrasRevealed.includes(index)) stages.push(stage);
    });
  }
  const visible = accumulate([], stages);
  return state.flipped || state.furiganaRevealed
    ? withFurigana(visible, plan.readingFields)
    : visible;
}

function withFurigana(visible: VisibleField[], readingFields: readonly string[]): VisibleField[] {
  return visible.map((shown) =>
    readingFields.includes(shown.field) ? { ...shown, furigana: true } : shown,
  );
}

function accumulate(visible: readonly VisibleField[], stages: readonly Stage[]): VisibleField[] {
  const result = visible.map((shown) => ({ ...shown }));
  for (const stage of stages) {
    for (const shown of stage.fields) {
      const existing = result.find((candidate) => candidate.field === shown.field);
      if (!existing) {
        result.push({ field: shown.field, furigana: shown.furigana });
      } else if (shown.furigana) {
        existing.furigana = true;
      }
    }
  }
  return result;
}

function addsSomething(
  stage: Stage,
  visible: readonly VisibleField[],
  fields: Entry['fields'],
  hasReading: (text: string) => boolean,
): boolean {
  return stage.fields.some((shown) => {
    const text = fields[shown.field]?.trim() ?? '';
    if (text === '') return false;
    const existing = visible.find((candidate) => candidate.field === shown.field);
    if (!existing) return true;
    return shown.furigana && !existing.furigana && hasReading(text);
  });
}
