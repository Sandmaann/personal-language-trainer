import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { EMPTY_MEDIA } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { renderApp } from '../testing/render';
import { parseBrackets } from '../testing/ruby';
import { createTestServices } from '../testing/services';

const ENTRY_ID = '00000000-0000-4000-8000-000000000001';
const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

async function renderEntry(path: string, language: 'en' | 'de' = 'en') {
  const entryRepository = createInMemoryEntryRepository();
  const categoryRepository = createInMemoryCategoryRepository();
  await entryRepository.save({
    ...record,
    id: ENTRY_ID,
    entryType: 'word',
    fields: { term: 'ab[xy]', translation: 'one', note: '' },
    categoryIds: [LEVEL_A1],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  });
  await categoryRepository.save({
    ...record,
    id: LEVEL_A1,
    name: 'A1',
    group: 'Level',
    kind: 'system',
    parentId: null,
  });
  renderApp({
    path,
    language,
    services: createTestServices({
      entryRepository,
      categoryRepository,
      parseRubyText: parseBrackets,
    }),
  });
}

describe('EntryPage', () => {
  it('shows the filled fields with readings and the categories', async () => {
    await renderEntry(`/entries/${ENTRY_ID}`);

    expect(await screen.findByRole('heading', { name: 'Word' })).toBeInTheDocument();
    expect(screen.getByText('xy').tagName).toBe('RT');
    expect(screen.getByText('one')).toBeInTheDocument();
    expect(screen.queryByText('Note')).toBeNull();
    expect(screen.getByText('Level: A1')).toBeInTheDocument();
  });

  it('uses module labels in the UI language', async () => {
    await renderEntry(`/entries/${ENTRY_ID}`, 'de');
    expect(await screen.findByRole('heading', { name: 'Wort' })).toBeInTheDocument();
    expect(screen.getByText('Niveau: A1')).toBeInTheDocument();
  });

  it.each(['00000000-0000-4000-8000-000000000999', 'nonsense'])(
    'says when entry %s does not exist',
    async (id) => {
      await renderEntry(`/entries/${id}`);
      expect(await screen.findByRole('heading', { name: 'Entry not found' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Add entry' })).toHaveAttribute(
        'href',
        '/entries/new',
      );
    },
  );

  it('shows brackets as text in a field without furigana', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save({
      ...record,
      id: ENTRY_ID,
      entryType: 'symbol',
      fields: { glyph: 'x[y]' },
      categoryIds: [],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    });
    renderApp({
      path: `/entries/${ENTRY_ID}`,
      services: createTestServices({ entryRepository, parseRubyText: parseBrackets }),
    });

    const glyph = await screen.findByText('x[y]');
    expect(glyph).toHaveAttribute('lang', 'ja');
    expect(document.querySelector('rt')).toBeNull();
  });

  it('shows the progress of the entry, details per direction on request', async () => {
    const services = createTestServices({
      clock: createFixedClock('2026-12-10T08:00:00.000Z'),
    });
    const created = await services.createEntry({
      entryType: 'word',
      fields: { term: 'aqua', translation: 'water' },
      categoryIds: [],
    });
    if (!created.ok) throw new Error('setup failed');
    const [forwardId = ''] = created.cardIds;
    await services.rateCard({
      cardId: forwardId,
      answer: 'again',
      helpStagesUsed: 0,
      answerDurationMs: 1,
    });
    const user = userEvent.setup();
    renderApp({ path: `/entries/${created.entryId}`, services });

    const region = await screen.findByRole('region', { name: 'Progress' });
    expect(region).toHaveTextContent('StatusLearning');
    expect(region).toHaveTextContent('Reviews1');
    expect(region).toHaveTextContent('Known0 %');
    expect(region).toHaveTextContent('Next reviewToday');

    await user.click(within(region).getByText('Per direction'));
    expect(within(region).getByRole('heading', { name: 'Word forward' })).toBeVisible();
    expect(within(region).getByRole('heading', { name: 'Word backward' })).toBeVisible();
  });

  it('keeps the entry usable when only its progress cannot be loaded', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save({
      ...record,
      id: ENTRY_ID,
      entryType: 'word',
      fields: { term: 'ab', translation: 'one' },
      categoryIds: [],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    });
    const services = createTestServices({ entryRepository });
    services.getEntryProgress = () => Promise.reject(new Error('log unavailable'));
    renderApp({ path: `/entries/${ENTRY_ID}`, services });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the progress.');
    expect(screen.getByRole('heading', { name: 'Word' })).toBeInTheDocument();
    expect(screen.getByText('one')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('says when the data cannot be loaded', async () => {
    const entryRepository = createInMemoryEntryRepository();
    entryRepository.get = () => Promise.reject(new Error('storage unavailable'));
    renderApp({ path: `/entries/${ENTRY_ID}`, services: createTestServices({ entryRepository }) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your data.');
  });

  it('edits fields in a dialog and keeps the entry type and cards', async () => {
    const { entryRepository, cardRepository, user } = await renderEditable();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' });
    expect(within(dialog).queryByRole('radio')).toBeNull();
    const translation = within(dialog).getByRole('textbox', { name: 'Translation (required)' });
    await user.clear(translation);
    await user.type(translation, 'two');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Changes saved.');
    expect(await screen.findByText('two')).toBeInTheDocument();
    expect((await entryRepository.get(ENTRY_ID))?.fields.translation).toBe('two');
    expect(await cardRepository.listByEntry(ENTRY_ID)).toHaveLength(1);
  });

  it('adds a missing direction and pauses a removed one in the edit dialog', async () => {
    const { cardRepository, user } = await renderEditable();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' });
    const directions = within(dialog).getByRole('group', { name: 'Practice directions' });
    expect(directions).toHaveTextContent(
      'A new direction starts from the beginning. A removed one pauses and keeps its progress.',
    );
    expect(within(directions).getByRole('checkbox', { name: 'Word forward' })).toBeChecked();
    expect(within(directions).getByRole('checkbox', { name: 'Word backward' })).not.toBeChecked();

    await user.click(within(directions).getByRole('checkbox', { name: 'Word backward' }));
    await user.click(within(directions).getByRole('checkbox', { name: 'Word forward' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Changes saved.');
    const cards = await cardRepository.listByEntry(ENTRY_ID);
    expect(cards.map(({ id, cardType, suspended }) => ({ id, cardType, suspended }))).toEqual([
      { id: '00000000-0000-4000-8000-000000000501', cardType: 'word-forward', suspended: true },
      { id: expect.any(String) as string, cardType: 'word-backward', suspended: undefined },
    ]);
  });

  it('adds a typed category in the edit dialog', async () => {
    const { entryRepository, user } = await renderEditable();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' });
    await user.type(
      within(dialog).getByRole('searchbox', { name: 'Search or add a category' }),
      'Topic: Doctor{Enter}',
    );
    expect(await within(dialog).findByRole('checkbox', { name: 'Doctor' })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Topic: Doctor')).toBeInTheDocument();
    expect((await entryRepository.get(ENTRY_ID))?.categoryIds).toHaveLength(1);
  });

  it('marks own categories in the module script with its language', async () => {
    const entryRepository = createInMemoryEntryRepository();
    const categoryRepository = createInMemoryCategoryRepository();
    const food = '00000000-0000-4000-8000-000000000601';
    await categoryRepository.save({
      ...record,
      id: food,
      name: '料理',
      group: null,
      kind: 'own',
      parentId: null,
    });
    await entryRepository.save({
      ...record,
      id: ENTRY_ID,
      entryType: 'word',
      fields: { term: 'ab', translation: 'one' },
      categoryIds: [food],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    });
    renderApp({
      path: `/entries/${ENTRY_ID}`,
      services: createTestServices({
        entryRepository,
        categoryRepository,
        isTargetScript: (text) => text === '料理',
      }),
    });

    expect(await screen.findByText('料理')).toHaveAttribute('lang', 'xx');
  });

  it('asks for a missing required field when saving', async () => {
    const { user } = await renderEditable();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' });

    await user.clear(within(dialog).getByRole('textbox', { name: 'Translation (required)' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await within(dialog).findByText('Please fill in this field.')).toBeInTheDocument();
  });

  it('deletes only after confirmation', async () => {
    const { entryRepository, user } = await renderEditable();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    await user.click(await screen.findByRole('button', { name: 'Delete entry' }));
    const confirm = screen.getByRole('dialog', { name: 'Delete this entry?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect((await entryRepository.get(ENTRY_ID))?.deletedAt).toBeUndefined();

    await user.click(screen.getByRole('button', { name: 'Delete entry' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete this entry?' })).getByRole('button', {
        name: 'Delete',
      }),
    );

    expect(await screen.findByRole('heading', { name: 'Entry deleted' })).toBeInTheDocument();
    expect((await entryRepository.get(ENTRY_ID))?.deletedAt).toBeDefined();
  });

  it('suspends and resumes the entry', async () => {
    const { entryRepository, user } = await renderEditable();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    await user.click(await screen.findByRole('checkbox', { name: 'Suspended' }));

    await waitFor(async () => {
      expect((await entryRepository.get(ENTRY_ID))?.suspended).toBe(true);
    });
    expect(
      await screen.findByText('This entry is suspended and does not come up for study.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Suspended' }));
    await waitFor(async () => {
      expect((await entryRepository.get(ENTRY_ID))?.suspended).toBe(false);
    });
  });
});

async function renderEditable() {
  const entryRepository = createInMemoryEntryRepository();
  const cardRepository = createInMemoryCardRepository();
  await entryRepository.save({
    ...record,
    id: ENTRY_ID,
    entryType: 'word',
    fields: { term: 'ab', translation: 'one' },
    categoryIds: [],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  });
  await cardRepository.save({
    ...record,
    id: '00000000-0000-4000-8000-000000000501',
    entryId: ENTRY_ID,
    cardType: 'word-forward',
    exerciseVariant: '1',
  });
  const user = userEvent.setup();
  renderApp({
    path: `/entries/${ENTRY_ID}`,
    services: createTestServices({ entryRepository, cardRepository }),
  });
  return { entryRepository, cardRepository, user };
}
