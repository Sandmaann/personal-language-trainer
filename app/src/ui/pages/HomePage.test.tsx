import { act, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GetTodayOverviewOutput } from '../../application/session/get-today-overview';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { EMPTY_MEDIA } from '../../domain/entry';
import { at } from '../../domain/testing/at';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import type { UiLanguage } from '../../domain/ui-language';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

function renderWith(
  getTodayOverview: () => Promise<GetTodayOverviewOutput>,
  language: UiLanguage = 'en',
) {
  const services = { ...createTestServices(), getTodayOverview };
  renderApp({ services, language });
}

function count(label: string): string | null {
  const term = screen.getByText(label, { selector: 'dt' });
  return within(term.parentElement ?? document.body).getByRole('definition').textContent;
}

describe('HomePage', () => {
  it('shows due, new and done cards and starts learning', async () => {
    renderWith(() => Promise.resolve({ due: 4, new: 2, done: 7 }));

    const start = await screen.findByRole('link', { name: 'Start learning' });
    expect(start).toHaveAttribute('href', '/learn');
    expect(count('Reviews due')).toBe('4');
    expect(count('New')).toBe('2');
    expect(count('Done today')).toBe('7');
  });

  it('says all is done instead of offering an empty session', async () => {
    renderWith(() => Promise.resolve({ due: 0, new: 0, done: 5 }));

    expect(await screen.findByText('All done for today.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Start learning' })).not.toBeInTheDocument();
  });

  it('says when the next learning card comes and keeps the way into the session', async () => {
    renderWith(() => Promise.resolve({ due: 1, new: 0, done: 1, waitMs: 4 * 60_000 + 1 }));

    expect(await screen.findByText('Next card in 5 minutes.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start learning' })).toBeInTheDocument();
  });

  it('offers adding an own sentence with the sentence type preselected', async () => {
    const module = createTestLanguageModule();
    const sentence = { ...at(module.entryTypes, 0), id: 'sentence' };
    const services = {
      ...createTestServices({
        languageModule: { ...module, entryTypes: [...module.entryTypes, sentence] },
      }),
      getTodayOverview: () => Promise.resolve({ due: 0, new: 0, done: 0 }),
    };
    renderApp({ services });

    expect(await screen.findByRole('link', { name: 'Add own sentence' })).toHaveAttribute(
      'href',
      '/entries/new?type=sentence',
    );
  });

  it('opens the plain entry form if the module has no sentence type', async () => {
    renderWith(() => Promise.resolve({ due: 0, new: 0, done: 0 }));

    expect(await screen.findByRole('link', { name: 'Add own sentence' })).toHaveAttribute(
      'href',
      '/entries/new',
    );
  });

  it('shows no learning rhythm section until a rhythm can be set', async () => {
    renderWith(() => Promise.resolve({ due: 3, new: 1, done: 0 }));

    await screen.findByRole('link', { name: 'Start learning' });
    expect(screen.queryByText(/rhythm|study days/iu)).not.toBeInTheDocument();
  });

  it('reloads the numbers when the tab becomes visible again', async () => {
    const overview = vi
      .fn<() => Promise<GetTodayOverviewOutput>>()
      .mockResolvedValueOnce({ due: 3, new: 0, done: 0 })
      .mockResolvedValue({ due: 2, new: 0, done: 1 });
    renderWith(overview);
    await screen.findByRole('link', { name: 'Start learning' });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await screen.findByText('1')).toBeInTheDocument();
    expect(count('Reviews due')).toBe('2');
  });

  it('says when the numbers cannot be loaded', async () => {
    renderWith(() => Promise.reject(new Error('broken')));

    expect(await screen.findByRole('alert')).toHaveTextContent("Could not load today's cards.");
  });

  it('shows the start page in German', async () => {
    renderWith(() => Promise.resolve({ due: 0, new: 1, done: 0 }), 'de');

    expect(await screen.findByRole('link', { name: 'Lernen starten' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Heute' })).toBeInTheDocument();
    expect(count('Heute erledigt')).toBe('0');
  });

  it('counts a newly created entry from the stored data', async () => {
    const entryRepository = createInMemoryEntryRepository();
    const cardRepository = createInMemoryCardRepository();
    const record = {
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2025-12-31T08:00:00.000Z',
      updatedAt: '2025-12-31T08:00:00.000Z',
    };
    const entryId = '00000000-0000-4000-8000-000000000001';
    await entryRepository.save({
      ...record,
      id: entryId,
      entryType: 'word',
      fields: { term: 'term', translation: 'x' },
      categoryIds: [],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    });
    await cardRepository.save({
      ...record,
      id: '00000000-0000-4000-8000-000000000011',
      entryId,
      cardType: 'word-forward',
      exerciseVariant: '1',
    });
    renderApp({ services: createTestServices({ entryRepository, cardRepository }) });

    await screen.findByRole('link', { name: 'Start learning' });
    expect(count('New')).toBe('1');
    expect(count('Reviews due')).toBe('0');
  });
});
