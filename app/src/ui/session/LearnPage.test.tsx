import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { renderApp } from '../testing/render';
import { createTestServices, type TestServicesOptions } from '../testing/services';

const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

async function setup(terms: string[], options: TestServicesOptions = {}) {
  const reviewLog = createInMemoryReviewLog();
  const services = createTestServices({
    entryRepository: createInMemoryEntryRepository(),
    cardRepository: createInMemoryCardRepository(),
    reviewLog,
    ...options,
  });
  for (const term of terms) {
    await services.createEntry({
      entryType: 'word',
      fields: { term, translation: `${term} (de)` },
      categoryIds: [],
    });
  }
  const user = userEvent.setup();
  renderApp({ path: '/learn', services });
  await screen.findByRole('heading', { name: 'Learning' });
  return { user, reviewLog, services };
}

const ALL = '2000-01-01T00:00:00.000Z';

describe('LearnPage', () => {
  it('says when there is nothing to study', async () => {
    await setup([]);
    expect(
      await screen.findByRole('heading', { name: 'Nothing to study right now' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add entry' })).toHaveAttribute('href', '/entries/new');
  });

  it('shows one card per entry and goes to the next card right after rating', async () => {
    const { user } = await setup(['alpha', 'beta']);

    expect(await screen.findByText('alpha')).toBeInTheDocument();
    const counters = screen.getByRole('list', { name: 'Cards left' });
    expect(within(counters).getByText('2 new')).toHaveAttribute('aria-current', 'true');
    expect(within(counters).getByText('0 learning')).not.toHaveAttribute('aria-current');
    expect(within(counters).getByText('0 reviews')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await user.keyboard('3');

    expect(await screen.findByText('beta')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Good/ })).toBeNull();
  });

  it('offers undo only after a rating of this session', async () => {
    const { user } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();

    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');

    expect(screen.getByRole('button', { name: /^Undo/ })).toHaveAttribute('aria-keyshortcuts', 'Z');
  });

  it('undoes the last rating and shows that card again at its question', async () => {
    const { user, reviewLog } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('1');
    await screen.findByText('beta');

    await user.click(screen.getByRole('button', { name: /^Undo/ }));

    expect(await screen.findByText('alpha')).toBeInTheDocument();
    expect(screen.queryByText('alpha (de)')).toBeNull();
    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toEqual([]);
    const counters = screen.getByRole('list', { name: 'Cards left' });
    expect(within(counters).getByText('2 new')).toBeInTheDocument();
    expect(within(counters).getByText('0 learning')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
  });

  it('undoes with the key and also from the summary', async () => {
    const { user, reviewLog } = await setup(['alpha']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('4');
    await screen.findByRole('heading', { name: 'Well done' });

    await user.keyboard('z');

    expect(await screen.findByText('alpha')).toBeInTheDocument();
    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toEqual([]);
  });

  it('does not undo after the session was ended', async () => {
    const { user, reviewLog } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');
    await user.click(screen.getByRole('button', { name: 'End session' }));
    await screen.findByRole('heading', { name: 'Well done' });

    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
    await user.keyboard('z');

    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Well done' })).toBeInTheDocument();
  });

  it('undoes several ratings in a row', async () => {
    const { user, reviewLog } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('4');
    await screen.findByText('beta');
    await user.keyboard('{Enter}');
    await user.keyboard('4');
    await screen.findByRole('heading', { name: 'Well done' });

    await user.keyboard('z');
    expect(await screen.findByText('beta')).toBeInTheDocument();
    await user.keyboard('z');

    expect(await screen.findByText('alpha')).toBeInTheDocument();
    expect(await reviewLog.listSince(ALL)).toEqual([]);
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
  });

  it('shows the undone card first, even if the queue would show another one', async () => {
    const clock = createFixedClock('2026-12-10T08:00:00.000Z');
    const { user } = await setup(['alpha', 'beta'], { clock });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('1');
    await screen.findByText('beta');
    // Alpha is due again by now, so it comes before beta once beta is a new card again.
    clock.set('2026-12-10T08:30:00.000Z');
    await user.keyboard('{Enter}');
    await user.keyboard('1');
    await screen.findByText('alpha');

    await user.keyboard('z');

    expect(await screen.findByText('beta')).toBeInTheDocument();
    expect(screen.queryByText('beta (de)')).toBeNull();
  });

  it('undoes with the key the learner chose', async () => {
    const { user, reviewLog, services } = await setup(['alpha', 'beta']);
    await services.updateSettings({ keyBindings: { undo: 'u' } });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');
    expect(await screen.findByRole('button', { name: /^Undo/ })).toHaveAttribute(
      'aria-keyshortcuts',
      'U',
    );

    await user.keyboard('u');

    expect(await screen.findByText('alpha')).toBeInTheDocument();
    expect(await reviewLog.listSince(ALL)).toEqual([]);
  });

  it('ignores undo while a rating is still being saved', async () => {
    const { user, reviewLog, services } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');
    let finishRating: () => void = () => undefined;
    const rate = services.rateCard;
    services.rateCard = async (input) => {
      await new Promise<void>((resolve) => {
        finishRating = resolve;
      });
      return rate(input);
    };
    await user.keyboard('{Enter}');
    await user.keyboard('3');

    await user.keyboard('z');
    finishRating();

    await waitFor(async () => {
      expect(await reviewLog.listSince(ALL)).toHaveLength(2);
    });
    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
  });

  it('brings an "Again" card back to its question in the same session', async () => {
    const { user, reviewLog } = await setup(['alpha']);
    await screen.findByText('alpha');

    await user.keyboard('{Enter}');
    await user.keyboard('1');

    await waitFor(async () => {
      expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toHaveLength(1);
    });
    expect(await screen.findByText('alpha')).toBeInTheDocument();
    const counters = screen.getByRole('list', { name: 'Cards left' });
    expect(within(counters).getByText('1 learning')).toHaveAttribute('aria-current', 'true');
    expect(within(counters).getByText('0 new')).toBeInTheDocument();
    expect(screen.queryByText('alpha (de)')).toBeNull();
  });

  it('ends the session at any time with a summary and keeps the ratings', async () => {
    const { user, reviewLog } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');

    await user.click(screen.getByRole('button', { name: 'End session' }));

    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
    expect(screen.getByText('You studied 1 card.')).toBeInTheDocument();
    expect(screen.getByText('Known at first try: 100 %')).toBeInTheDocument();
    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toHaveLength(1);
  });

  it('shows the details of the summary', async () => {
    const { user } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');
    await screen.findByText('beta');
    await user.keyboard('{Enter}');
    await user.keyboard('2');

    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
    expect(screen.getByText('Known at first try: 100 %')).toBeInTheDocument();
    expect(
      screen.getByText("Again 0 · Hard 1 · Good 1 · Easy 0 · Don't know 0"),
    ).toBeInTheDocument();
    expect(screen.getByText('0 % of the cards')).toBeInTheDocument();
    expect(screen.getByText('2 new · 0 reviewed · 0 shown again')).toBeInTheDocument();
    expect(screen.getByText(/min, about \d+ s per answer/u)).toBeInTheDocument();
  });

  it('hides the summary parts the learner switched off', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    await settingsRepository.save({
      ...record,
      id: '00000000-0000-4000-8000-000000000900',
      uiLanguage: 'en',
      theme: 'system',
      hiddenSummaryParts: ['answers', 'time'],
    });
    const { user } = await setup(['alpha'], { settingsRepository });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('4');

    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
    expect(screen.queryByText('First answers')).toBeNull();
    expect(screen.queryByText('Time')).toBeNull();
    expect(screen.getByText('With help')).toBeInTheDocument();
    expect(screen.getByText('Cards')).toBeInTheDocument();
  });

  it('says when the next card comes if only later learning cards are left', async () => {
    // Morning: Hard on a new card schedules it for later the same study day.
    const { user } = await setup(['alpha'], {
      clock: createFixedClock('2026-12-10T08:00:00.000Z'),
    });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('2');

    expect(await screen.findByText(/Next card in \d+ minutes?\./u)).toBeInTheDocument();
    expect(screen.getByText('1 learning')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End session' })).toBeInTheDocument();
  });

  it('shows the waiting card once its time has come, and not after ending', async () => {
    const clock = createFixedClock('2026-12-10T08:00:00.000Z');
    const { user } = await setup(['alpha', 'beta'], { clock });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('2');
    await screen.findByText('beta');
    await user.keyboard('{Enter}');
    // The waiting view sets its timer when it appears, so fake timers must be on before that.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await user.keyboard('2');
      await screen.findByText(/Next card in/u);
      clock.set('2026-12-10T23:00:00.000Z');
      await act(async () => {
        await vi.runOnlyPendingTimersAsync();
      });
      expect(await screen.findByText('alpha')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not bring a card back after ending while waiting', async () => {
    const clock = createFixedClock('2026-12-10T08:00:00.000Z');
    const { user } = await setup(['alpha'], { clock });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await user.keyboard('2');
      await screen.findByText(/Next card in/u);
      await user.click(screen.getByRole('button', { name: 'End session' }));
      expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();

      clock.set('2026-12-10T23:00:00.000Z');
      await act(async () => {
        await vi.runOnlyPendingTimersAsync();
      });
      expect(screen.getByRole('heading', { name: 'Well done' })).toBeInTheDocument();
      expect(screen.queryByText('alpha')).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the summary when the queue is empty', async () => {
    const { user } = await setup(['alpha']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('4');

    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
  });

  it('explains when ratings cannot be saved', async () => {
    const failed = Promise.reject(new Error('model missing'));
    failed.catch(() => undefined);
    const { user, reviewLog } = await setup(['alpha'], { scheduler: failed });
    await screen.findByText('alpha');

    await user.keyboard('{Enter}');
    await user.keyboard('3');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ratings cannot be saved right now.',
    );
    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toEqual([]);
  });

  it('says when the cards cannot be loaded', async () => {
    const cardRepository = createInMemoryCardRepository();
    cardRepository.list = () => Promise.reject(new Error('storage unavailable'));
    await setup([], { cardRepository });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your cards.');
  });

  it('ends without ratings with a friendly note instead of "nothing to study"', async () => {
    const { user } = await setup(['alpha']);
    await screen.findByText('alpha');

    await user.click(screen.getByRole('button', { name: 'End session' }));

    expect(await screen.findByRole('heading', { name: 'Session ended' })).toBeInTheDocument();
    expect(screen.queryByText('Nothing to study right now')).toBeNull();
  });

  it('stays on the summary when a rating finishes after ending', async () => {
    let finishRating: () => void = () => undefined;
    const services = createTestServices({
      entryRepository: createInMemoryEntryRepository(),
      cardRepository: createInMemoryCardRepository(),
    });
    for (const term of ['alpha', 'beta']) {
      await services.createEntry({
        entryType: 'word',
        fields: { term, translation: `${term} (de)` },
        categoryIds: [],
      });
    }
    const rate = services.rateCard;
    services.rateCard = async (input) => {
      await new Promise<void>((resolve) => {
        finishRating = resolve;
      });
      return rate(input);
    };
    const user = userEvent.setup();
    renderApp({ path: '/learn', services });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');
    await user.keyboard('3');

    await user.click(screen.getByRole('button', { name: 'End session' }));
    await screen.findByRole('heading', { name: 'Session ended' });
    finishRating();

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('heading', { name: 'Session ended' })).toBeInTheDocument();
    expect(screen.queryByText('beta')).toBeNull();
  });

  it('starts a new session when the start in the URL is invalid', async () => {
    const services = createTestServices();
    await services.createEntry({
      entryType: 'word',
      fields: { term: 'alpha', translation: 'a' },
      categoryIds: [],
    });
    renderApp({ path: '/learn?since=nonsense', services });
    expect(await screen.findByText('alpha')).toBeInTheDocument();
  });

  it('edits the current entry and shows the same card again with the new content', async () => {
    const { user, reviewLog } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' });
    const term = await within(dialog).findByRole('textbox', { name: 'Term (required)' });
    await user.clear(term);
    await user.type(term, 'alpha2');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('alpha2')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      within(screen.getByRole('list', { name: 'Cards left' })).getByText('2 new'),
    ).toBeInTheDocument();
    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toEqual([]);
  });

  it('does not rate with card keys while the edit dialog is open', async () => {
    const { user, reviewLog } = await setup(['alpha']);
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await screen.findByRole('dialog', { name: 'Edit entry' });
    await user.keyboard('3');

    expect(await reviewLog.listSince('2000-01-01T00:00:00.000Z')).toEqual([]);
  });

  it('moves on to the next card after deleting the current entry', async () => {
    const { user } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(await screen.findByRole('button', { name: 'Delete entry' }));
    const confirm = screen.getByRole('dialog', { name: 'Delete this entry?' });
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('beta')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Cards left' })).getByText('1 new'),
    ).toBeInTheDocument();
  });

  it('moves on to the next card after suspending the current entry', async () => {
    const { user } = await setup(['alpha', 'beta']);
    await screen.findByText('alpha');

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Suspended' }));

    expect(await screen.findByText('beta')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
