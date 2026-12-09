import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createInMemoryReviewLog } from '../../adapters/in-memory/review-log';
import { renderApp } from '../testing/render';
import { createTestServices, type TestServicesOptions } from '../testing/services';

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
  return { user, reviewLog };
}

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
    expect(screen.getByText('2 cards left')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await user.keyboard('3');

    expect(await screen.findByText('beta')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Good/ })).toBeNull();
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
    expect(screen.getByText('1 card left')).toBeInTheDocument();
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
    expect(screen.getByText('2 cards left')).toBeInTheDocument();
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
    expect(screen.getByText('1 card left')).toBeInTheDocument();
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
