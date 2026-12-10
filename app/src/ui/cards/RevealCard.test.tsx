import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import type { Entry } from '../../domain/entry';
import { DEFAULT_KEY_BINDINGS, type KeyBindings } from '../../domain/key-bindings';
import { at } from '../../domain/testing/at';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { createI18n } from '../i18n/i18n';
import { ServicesProvider } from '../services-context';
import { parseBrackets } from '../testing/ruby';
import { createTestServices } from '../testing/services';
import { RevealCard, type RatingResult } from './RevealCard';

const module = createTestLanguageModule();
const wordType = at(module.entryTypes, 0);
const wordForward = at(module.cardTypes, 0);
const wordBackward = at(module.cardTypes, 1);
/** Like the recognition cards of the Japanese module: no help stage, furigana on request. */
const noHelp = {
  ...wordForward,
  stages: wordForward.stages.filter((stage) => stage.kind !== 'help'),
};

const word: Entry['fields'] = { term: 'ab[xy]', translation: 'one', note: 'a note' };

interface Options {
  cardType?: typeof wordForward;
  fields?: Entry['fields'];
  keyBindings?: KeyBindings;
  onFlip?: (result: { helpStagesUsed: number }) => void;
  onRate?: (result: RatingResult) => void;
  onOutside?: () => void;
  language?: 'en' | 'de';
}

function renderCard({
  cardType = wordForward,
  fields = word,
  keyBindings = DEFAULT_KEY_BINDINGS,
  onFlip,
  onRate,
  onOutside = () => undefined,
  language = 'en',
}: Options = {}) {
  const result = render(
    <ServicesProvider services={{ ...createTestServices(), parseRubyText: parseBrackets }}>
      <I18nextProvider i18n={createI18n(language)}>
        <input aria-label="elsewhere" />
        <button type="button" onClick={onOutside}>
          outside
        </button>
        <RevealCard
          cardType={cardType}
          entryType={wordType}
          fields={fields}
          keyBindings={keyBindings}
          {...(onFlip ? { onFlip } : {})}
          {...(onRate ? { onRate } : {})}
        />
      </I18nextProvider>
    </ServicesProvider>,
  );
  return { ...result, card: screen.getByRole('region', { name: cardType.label.en }) };
}

function reading(container: HTMLElement): HTMLElement | null {
  return container.querySelector('rt');
}

describe('RevealCard', () => {
  it('shows only the question at first', () => {
    const { card, container } = renderCard();

    expect(card).toHaveTextContent('ab');
    expect(card).not.toHaveTextContent('one');
    expect(reading(container)).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: /Help: Reading/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Flip/ })).toBeInTheDocument();
  });

  it('reveals the next help stage on "Help"', async () => {
    const user = userEvent.setup();
    const { container } = renderCard();

    await user.click(screen.getByRole('button', { name: /Help/ }));

    expect(reading(container)).not.toHaveAttribute('aria-hidden');
    expect(screen.getByRole('button', { name: /Help/ })).toBeDisabled();
  });

  it('disables "Help" when the card type has no help stage', () => {
    renderCard({ cardType: wordBackward });

    expect(screen.getByRole('button', { name: /^Help/ })).toBeDisabled();
  });

  it('disables "Help" when the help stage would add nothing', () => {
    renderCard({ fields: { ...word, term: 'ab' } });

    expect(screen.getByRole('button', { name: /^Help/ })).toBeDisabled();
  });

  it('jumps to the answer on "Flip" and reports no help used', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { card } = renderCard({ onFlip });

    await user.click(screen.getByRole('button', { name: /Flip/ }));

    expect(within(card).getByText('Translation')).toBeInTheDocument();
    expect(card).toHaveTextContent('one');
    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 0 });
    expect(screen.queryByRole('button', { name: /Flip/ })).not.toBeInTheDocument();
    expect(card).toHaveFocus();
  });

  it('reports the help stages used before flipping', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    renderCard({ onFlip });

    await user.click(screen.getByRole('button', { name: /Help/ }));
    await user.click(screen.getByRole('button', { name: /Flip/ }));

    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 1 });
  });

  it('shows one button per extra after flipping and hides it once revealed', async () => {
    const user = userEvent.setup();
    const { card } = renderCard();
    expect(screen.queryByRole('button', { name: /Note/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Flip/ }));
    await user.click(screen.getByRole('button', { name: /Note/ }));

    expect(card).toHaveTextContent('a note');
    expect(screen.queryByRole('button', { name: /Note/ })).not.toBeInTheDocument();
  });

  it('shows no extra button when the extra is empty', async () => {
    const user = userEvent.setup();
    const { card } = renderCard({ fields: { ...word, note: '' } });

    await user.click(screen.getByRole('button', { name: /Flip/ }));

    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers furigana as their own help when the visible text has readings', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { container } = renderCard({ cardType: noHelp, onFlip });

    const furigana = screen.getByRole('button', { name: /Furigana/ });
    expect(furigana).toHaveTextContent('F');
    expect(furigana).toHaveAttribute('aria-keyshortcuts', 'F');
    await user.click(furigana);

    expect(reading(container)).not.toHaveAttribute('aria-hidden');
    expect(screen.queryByRole('button', { name: /Furigana/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Flip/ }));
    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 1 });
  });

  it('shows furigana with their key', async () => {
    const user = userEvent.setup();
    const { container } = renderCard({ cardType: noHelp });

    await user.keyboard('f');

    expect(reading(container)).not.toHaveAttribute('aria-hidden');
  });

  it('offers no furigana when the text has no readings', () => {
    renderCard({ cardType: noHelp, fields: { ...word, term: 'ab' } });

    expect(screen.queryByRole('button', { name: /Furigana/ })).not.toBeInTheDocument();
  });

  it('shows all readings after flipping without counting them', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { container } = renderCard({ cardType: noHelp, onFlip });

    await user.keyboard('{Enter}');

    expect(reading(container)).not.toHaveAttribute('aria-hidden');
    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 0 });
  });

  it('marks target-language text and leaves source-language text unmarked', async () => {
    const user = userEvent.setup();
    const { card } = renderCard();
    await user.click(screen.getByRole('button', { name: /Flip/ }));

    expect(card.querySelector('[lang]')).toHaveTextContent(/^ab\(?xy\)?$/);
    expect(within(card).getByText('one').closest('[lang]')).toBeNull();
  });

  it('shows module labels and buttons in the UI language', () => {
    renderCard({ language: 'de' });

    expect(screen.getByRole('button', { name: /Hilfe: Reading/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Umdrehen/ })).toHaveTextContent('Enter');
  });
});

describe('RevealCard keyboard', () => {
  it('shows the keys on the buttons', async () => {
    const user = userEvent.setup();
    renderCard();

    expect(screen.getByRole('button', { name: /Help/ })).toHaveTextContent('Space');
    expect(screen.getByRole('button', { name: /Help/ })).toHaveAttribute(
      'aria-keyshortcuts',
      'Space',
    );
    expect(screen.getByRole('button', { name: /Flip/ })).toHaveAttribute(
      'aria-keyshortcuts',
      'Enter',
    );

    await user.keyboard('{Enter}');
    const note = screen.getByRole('button', { name: /Note/ });
    expect(note).toHaveTextContent('E');
    expect(note).toHaveAttribute('aria-keyshortcuts', 'E Space');
  });

  it('reveals help with Space and flips with Enter', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { container, card } = renderCard({ onFlip });

    await user.keyboard(' ');
    expect(reading(container)).not.toHaveAttribute('aria-hidden');

    await user.keyboard('{Enter}');
    expect(card).toHaveTextContent('one');
    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 1 });
  });

  it('keeps Space from scrolling the page', () => {
    renderCard();

    expect(fireEvent.keyDown(document.body, { key: ' ' })).toBe(false);
    expect(fireEvent.keyDown(document.body, { key: 'x' })).toBe(true);
  });

  it('reveals extras with Space or their own key after flipping, ignoring Shift', async () => {
    const user = userEvent.setup();
    const { card } = renderCard();
    await user.keyboard('{Enter}');

    await user.keyboard('E');

    expect(card).toHaveTextContent('a note');
  });

  it('reveals the next extra with Space after flipping', async () => {
    const user = userEvent.setup();
    const { card } = renderCard();

    await user.keyboard('{Enter} ');

    expect(card).toHaveTextContent('a note');
  });

  it('ignores keys while typing and with Ctrl, Alt or Meta', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    renderCard({ onFlip });

    await user.click(screen.getByRole('textbox', { name: 'elsewhere' }));
    await user.keyboard('{Enter} ');
    await user.keyboard('{Control>}{Enter}{/Control}');
    fireEvent.keyDown(document.body, { key: 'Enter', altKey: true });
    fireEvent.keyDown(document.body, { key: 'Enter', metaKey: true });

    expect(onFlip).not.toHaveBeenCalled();
  });

  it('ignores a held key repeating', () => {
    const onFlip = vi.fn();
    renderCard({ onFlip });

    fireEvent.keyDown(document.body, { key: 'Enter', repeat: true });

    expect(onFlip).not.toHaveBeenCalled();
  });

  it('takes the focus when shown', () => {
    const { card } = renderCard();

    expect(card).toHaveFocus();
  });

  it('flips with Enter even when a card button has the focus, without pressing it', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { container } = renderCard({ onFlip });

    screen.getByRole('button', { name: /Help/ }).focus();
    await user.keyboard('{Enter}');

    expect(onFlip).toHaveBeenCalledExactlyOnceWith({ helpStagesUsed: 0 });
    expect(container.querySelector('rt')).not.toHaveAttribute('aria-hidden');
  });

  it('reveals help with Space even when the flip button has the focus', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const { container } = renderCard({ onFlip });

    screen.getByRole('button', { name: /Flip/ }).focus();
    await user.keyboard(' ');

    expect(onFlip).not.toHaveBeenCalled();
    expect(reading(container)).not.toHaveAttribute('aria-hidden');
  });

  it('leaves Enter to a focused button outside the card', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    const onOutside = vi.fn();
    renderCard({ onFlip, onOutside });

    screen.getByRole('button', { name: 'outside' }).focus();
    await user.keyboard('{Enter}');

    expect(onOutside).toHaveBeenCalledOnce();
    expect(onFlip).not.toHaveBeenCalled();
  });

  it('uses changed key bindings', async () => {
    const user = userEvent.setup();
    const onFlip = vi.fn();
    renderCard({ keyBindings: { ...DEFAULT_KEY_BINDINGS, flip: 'g' }, onFlip });

    expect(screen.getByRole('button', { name: /Flip/ })).toHaveTextContent('G');
    await user.keyboard('{Enter}');
    expect(onFlip).not.toHaveBeenCalled();

    await user.keyboard('g');
    expect(onFlip).toHaveBeenCalledOnce();
  });

  it('stops listening when the card is gone', () => {
    const onFlip = vi.fn();
    const { unmount } = renderCard({ onFlip });

    unmount();
    fireEvent.keyDown(document.body, { key: 'Enter' });

    expect(onFlip).not.toHaveBeenCalled();
  });
});

describe('RevealCard rating', () => {
  const ratingButton = (name: RegExp) =>
    within(screen.getByRole('group', { name: 'How well did you know it?' })).getByRole('button', {
      name,
    });

  it('shows no rating before flipping', () => {
    renderCard({ onRate: vi.fn() });
    expect(screen.queryByRole('group', { name: 'How well did you know it?' })).toBeNull();
  });

  it('shows no rating without a rating handler', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('group', { name: 'How well did you know it?' })).toBeNull();
  });

  it('offers Again, Hard, Good, Easy and "don\'t know" with their keys after flipping', async () => {
    const user = userEvent.setup();
    renderCard({ onRate: vi.fn() });
    await user.keyboard('{Enter}');

    for (const [name, key] of [
      [/Again/, '1'],
      [/Hard/, '2'],
      [/Good/, '3'],
      [/Easy/, '4'],
      [/Don't know/, '0'],
    ] as const) {
      const button = ratingButton(name);
      expect(button).toBeEnabled();
      expect(button).toHaveAttribute('aria-keyshortcuts', key);
      expect(button).toHaveTextContent(key);
    }
    expect(screen.queryByText('After help: at most Hard')).toBeNull();
  });

  it('rates by touch with the help stages used and the answer duration', async () => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    renderCard({ onRate });
    await user.keyboard('{Enter}');
    now.mockReturnValue(5_250);

    await user.click(ratingButton(/Good/));

    expect(onRate).toHaveBeenCalledExactlyOnceWith({
      answer: 'good',
      helpStagesUsed: 0,
      answerDurationMs: 4_250,
    });
    now.mockRestore();
  });

  it.each([
    ['1', 'again'],
    ['2', 'hard'],
    ['3', 'good'],
    ['4', 'easy'],
    ['0', 'dont-know'],
  ])('rates with key %s as %s', async (key, answer) => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    renderCard({ onRate });
    await user.keyboard('{Enter}');

    await user.keyboard(key);

    expect(onRate).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ answer }));
  });

  it('ignores rating keys before flipping', async () => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    renderCard({ onRate });
    await user.keyboard('3');
    expect(onRate).not.toHaveBeenCalled();
  });

  it('allows at most Hard after help, by touch and by key', async () => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    renderCard({ onRate });
    await user.keyboard(' ');
    await user.keyboard('{Enter}');

    expect(ratingButton(/Good/)).toBeDisabled();
    expect(ratingButton(/Easy/)).toBeDisabled();
    expect(ratingButton(/Hard/)).toBeEnabled();
    expect(ratingButton(/Don't know/)).toBeEnabled();
    expect(screen.getByText('After help: at most Hard')).toBeInTheDocument();

    await user.keyboard('3');
    await user.keyboard('4');
    expect(onRate).not.toHaveBeenCalled();

    await user.keyboard('2');
    expect(onRate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ answer: 'hard', helpStagesUsed: 1 }),
    );
  });

  it('counts furigana as help for the rating', async () => {
    const user = userEvent.setup();
    renderCard({ cardType: noHelp, onRate: vi.fn() });
    await user.keyboard('f');
    await user.keyboard('{Enter}');
    expect(ratingButton(/Good/)).toBeDisabled();
  });

  it('ignores its keys while a dialog is open', async () => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    const { card } = renderCard({ onRate });
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.append(dialog);

    await user.keyboard('{Enter}');
    expect(card).not.toHaveTextContent('one');

    dialog.remove();
    card.focus();
    await user.keyboard('{Enter}');
    expect(card).toHaveTextContent('one');
  });

  it('rates only once', async () => {
    const user = userEvent.setup();
    const onRate = vi.fn();
    renderCard({ onRate });
    await user.keyboard('{Enter}');

    await user.keyboard('1');
    await user.keyboard('3');

    expect(onRate).toHaveBeenCalledOnce();
    expect(ratingButton(/Good/)).toBeDisabled();
  });

  it('keeps the extras available next to the rating', async () => {
    const user = userEvent.setup();
    renderCard({ onRate: vi.fn() });
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: /Note/ })).toBeInTheDocument();
  });

  it('shows the rating in the UI language', async () => {
    const user = userEvent.setup();
    renderCard({ onRate: vi.fn(), language: 'de' });
    await user.keyboard('{Enter}');
    const group = screen.getByRole('group', { name: 'Wie gut wusstest du es?' });
    expect(within(group).getByRole('button', { name: /Nochmal/ })).toBeInTheDocument();
    expect(within(group).getByRole('button', { name: /Weiß nicht/ })).toBeInTheDocument();
  });
});
