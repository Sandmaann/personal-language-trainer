import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryCardRepository } from '../../adapters/in-memory/card-repository';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { Category } from '../../domain/category';
import { EMPTY_MEDIA, type Entry } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { renderApp } from '../testing/render';
import { parseBrackets } from '../testing/ruby';
import { createTestServices } from '../testing/services';

const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const BASICS = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f02';
const OWN = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f03';
const HIDDEN = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f04';
const JAPANESE = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f05';

const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function category(
  id: string,
  name: string,
  group: string | null,
  kind: Category['kind'],
): Category {
  return { ...record, id, name, group, kind, parentId: null };
}

function entry(id: string, fields: Record<string, string>, categoryIds: string[] = []): Entry {
  return {
    ...record,
    id,
    entryType: 'word',
    fields,
    categoryIds,
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  };
}

const neverTargetScript: (text: string) => boolean = () => false;

async function setup({
  entries = [] as Entry[],
  preselect = true,
  extraCategories = [] as Category[],
  isTargetScript = neverTargetScript,
  cardTypeDefaults = undefined as Record<string, string[]> | undefined,
} = {}) {
  const entryRepository = createInMemoryEntryRepository();
  const cardRepository = createInMemoryCardRepository();
  const categoryRepository = createInMemoryCategoryRepository();
  const settingsRepository = createInMemorySettingsRepository();
  for (const item of entries) await entryRepository.save(item);
  await categoryRepository.save(category(LEVEL_A1, 'A1', 'Level', 'system'));
  await categoryRepository.save(category(BASICS, 'Basics', null, 'system'));
  await categoryRepository.save(category(OWN, 'Doctor', 'Topic', 'own'));
  for (const extra of extraCategories) await categoryRepository.save(extra);
  if (!preselect || cardTypeDefaults) {
    await settingsRepository.save({
      ...record,
      id: '00000000-0000-4000-8000-000000000999',
      uiLanguage: 'en',
      theme: 'system',
      preselectRecentCategories: preselect,
      ...(cardTypeDefaults ? { cardTypeDefaults } : {}),
    });
  }
  const user = userEvent.setup();
  const services = createTestServices({
    entryRepository,
    cardRepository,
    categoryRepository,
    settingsRepository,
    parseRubyText: parseBrackets,
    isTargetScript,
  });
  renderApp({ path: '/entries/new', services });
  await screen.findByRole('heading', { name: 'New entry' });
  return { user, services, entryRepository, cardRepository, categoryRepository };
}

describe('NewEntryPage', () => {
  it('shows the fields of the chosen entry type from the module', async () => {
    const { user } = await setup();

    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Translation (required)' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Note' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Symbol' }));

    expect(screen.getByRole('textbox', { name: 'Glyph (required)' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Term/ })).toBeNull();
  });

  it('preselects the entry type given in the URL', async () => {
    renderApp({ path: '/entries/new?type=symbol', services: createTestServices() });

    expect(await screen.findByRole('radio', { name: 'Symbol' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Glyph (required)' })).toBeInTheDocument();
  });

  it('starts with the first entry type for an unknown type in the URL', async () => {
    renderApp({ path: '/entries/new?type=%3Cb%3E', services: createTestServices() });

    expect(await screen.findByRole('radio', { name: 'Word' })).toBeChecked();
  });

  it('marks target-language fields with their language', async () => {
    await setup();
    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toHaveAttribute('lang', 'xx');
    expect(screen.getByRole('textbox', { name: 'Translation (required)' })).not.toHaveAttribute(
      'lang',
    );
  });

  it('previews furigana while typing', async () => {
    const { user } = await setup();

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'ab[[xy]');

    const preview = screen.getByLabelText('Preview');
    expect(within(preview).getByText('xy').tagName).toBe('RT');
  });

  it('saves the entry with its cards and starts the next one with the same type', async () => {
    const { user, entryRepository, cardRepository } = await setup();

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'aqua');
    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'Wasser');
    await user.click(screen.getByRole('checkbox', { name: 'A1' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Saved.');
    expect(notice).toHaveTextContent('aqua – Wasser');
    expect(within(notice).getByText('aqua').closest('[lang]')).toHaveAttribute('lang', 'ja');
    const [saved] = await entryRepository.list();
    expect(saved).toMatchObject({
      entryType: 'word',
      fields: { term: 'aqua', translation: 'Wasser' },
      categoryIds: [LEVEL_A1],
    });
    expect(await cardRepository.listByEntry(saved?.id ?? '')).toHaveLength(2);
    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toHaveValue('');
    expect(screen.getByRole('link', { name: 'Show entry' })).toHaveAttribute(
      'href',
      `/entries/${saved?.id ?? ''}`,
    );
  });

  it('shows the saved word at the top and is ready for the next entry', async () => {
    const { user } = await setup();

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'ab[[xy]');
    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'one');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const notice = await screen.findByRole('status');
    expect(within(notice).getByText('xy').tagName).toBe('RT');
    expect(notice).toHaveTextContent('one');
    const term = screen.getByRole('textbox', { name: 'Term (required)' });
    expect(notice.compareDocumentPosition(term) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(term).toHaveFocus();

    await user.keyboard('cd');
    expect(screen.getByRole('status')).toHaveTextContent('one');

    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'two');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('cd – two');
    });
  });

  it('says next to the save button which required fields are missing and focuses the first', async () => {
    const { user, entryRepository } = await setup();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Not saved. Please fill in: Term, Translation');
    expect(alert.nextElementSibling).toBe(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toHaveFocus();
    expect(await entryRepository.list()).toEqual([]);

    await user.keyboard('aqua');
    expect(screen.getByRole('alert')).toHaveTextContent('Not saved. Please fill in: Translation');
    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toBeValid();
    expect(screen.getByRole('textbox', { name: 'Term (required)' })).toHaveFocus();
  });

  it('asks for missing required fields', async () => {
    const { user, entryRepository } = await setup();

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'aqua');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Please fill in this field.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Translation (required)' })).toBeInvalid();
    expect(screen.getByRole('textbox', { name: 'Translation (required)' })).toHaveFocus();
    expect(await entryRepository.list()).toEqual([]);
  });

  it('groups categories, system categories with module labels first', async () => {
    await setup();
    const group = screen.getByRole('group', { name: 'Categories' });
    const labels = within(group)
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent);
    expect(labels).toEqual(['A1', 'Basics', 'Doctor']);
    expect(within(group).getByText('Level')).toBeInTheDocument();
    expect(within(group).getByText('Topic')).toBeInTheDocument();
  });

  it('filters the categories while typing', async () => {
    const { user } = await setup();
    await screen.findByRole('checkbox', { name: 'Doctor' });

    await user.type(screen.getByRole('searchbox', { name: 'Search or add a category' }), 'doc');

    expect(screen.getByRole('checkbox', { name: 'Doctor' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'A1' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add "doc"' })).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search or add a category' }), 'tor');
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Search or add a category' }));
    await user.type(
      screen.getByRole('searchbox', { name: 'Search or add a category' }),
      'topic: doctor',
    );
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull();

    await user.clear(screen.getByRole('searchbox', { name: 'Search or add a category' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search or add a category' }), 'xyz');
    expect(screen.getByText('No matching category.')).toBeInTheDocument();
  });

  it('adds a typed category with Enter, selects it and saves it with the entry', async () => {
    const { user, entryRepository, categoryRepository } = await setup({ preselect: false });
    const search = await screen.findByRole('searchbox', { name: 'Search or add a category' });

    await user.type(search, 'Course: Lesson 12{Enter}');

    expect(await screen.findByRole('checkbox', { name: 'Lesson 12' })).toBeChecked();
    expect(search).toHaveValue('');
    expect(screen.getByText('Course')).toBeInTheDocument();
    const created = (await categoryRepository.list()).find((saved) => saved.name === 'Lesson 12');
    expect(created).toMatchObject({ group: 'Course', kind: 'own' });

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'aqua');
    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'Wasser');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('status');
    expect((await entryRepository.list())[0]?.categoryIds).toEqual([created?.id]);
  });

  it('does not add a category with the Enter that confirms an input method conversion', async () => {
    const { categoryRepository } = await setup({ preselect: false });
    const search = await screen.findByRole('searchbox', { name: 'Search or add a category' });
    fireEvent.change(search, { target: { value: '料' } });
    fireEvent.keyDown(search, { key: 'Enter', isComposing: true });
    fireEvent.change(search, { target: { value: '料理' } });
    fireEvent.keyDown(search, { key: 'Enter', keyCode: 229 });
    fireEvent.change(search, { target: { value: '料理の本' } });

    fireEvent.keyDown(search, { key: 'Enter' });

    expect(await screen.findByRole('checkbox', { name: '料理の本' })).toBeChecked();
    const names = (await categoryRepository.list()).map((saved) => saved.name);
    expect(names).not.toContain('料');
    expect(names).not.toContain('料理');
  });

  it('adds a category only once on a double click', async () => {
    const { user, services, categoryRepository } = await setup({ preselect: false });
    const search = await screen.findByRole('searchbox', { name: 'Search or add a category' });
    await user.type(search, 'Course: Lesson 12');
    // Hold the first call so that the second click arrives while it is still running.
    const createCategory = services.createCategory;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    services.createCategory = async (input) => {
      await held;
      return createCategory(input);
    };

    await user.dblClick(screen.getByRole('button', { name: 'Add "Course: Lesson 12"' }));
    release();

    expect(await screen.findByRole('checkbox', { name: 'Lesson 12' })).toBeChecked();
    expect(
      (await categoryRepository.list()).filter((saved) => saved.name === 'Lesson 12'),
    ).toHaveLength(1);
  });

  it('selects an existing category instead of adding a duplicate', async () => {
    const { user, categoryRepository } = await setup({ preselect: false });
    const search = await screen.findByRole('searchbox', { name: 'Search or add a category' });

    await user.type(search, 'niveau: a1');
    await user.click(screen.getByRole('button', { name: 'Add "niveau: a1"' }));

    expect(await screen.findByRole('checkbox', { name: 'A1' })).toBeChecked();
    expect(await categoryRepository.list()).toHaveLength(3);
  });

  it('offers a hidden system category only once it is assigned', async () => {
    const { user } = await setup({
      preselect: false,
      extraCategories: [{ ...category(HIDDEN, 'N5', 'Level', 'system'), hidden: true }],
    });
    await screen.findByRole('checkbox', { name: 'A1' });
    expect(screen.queryByRole('checkbox', { name: 'N5' })).toBeNull();

    await user.type(
      screen.getByRole('searchbox', { name: 'Search or add a category' }),
      'Level: N5{Enter}',
    );

    expect(await screen.findByRole('checkbox', { name: 'N5' })).toBeChecked();
  });

  it('explains why a category cannot be added and keeps the text', async () => {
    const { user, categoryRepository } = await setup({ preselect: false });
    const search = await screen.findByRole('searchbox', { name: 'Search or add a category' });

    await user.type(search, 'Topic:{Enter}');

    expect(await screen.findByText('Please enter a name.')).toBeInTheDocument();
    expect(search).toHaveAttribute('aria-invalid', 'true');
    expect(search).toHaveValue('Topic:');
    expect(await categoryRepository.list()).toHaveLength(3);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('marks own categories in the module script with its language', async () => {
    await setup({
      extraCategories: [category(JAPANESE, '料理', null, 'own')],
      isTargetScript: (text) => text === '料理',
    });

    const food = await screen.findByRole('checkbox', { name: '料理' });
    expect(food.closest('label')?.querySelector('[lang]')).toHaveAttribute('lang', 'xx');
    expect(
      screen.getByRole('checkbox', { name: 'Doctor' }).closest('label')?.querySelector('[lang]'),
    ).toBeNull();
  });

  it('preselects the categories of the last created entry', async () => {
    await setup({ entries: [entry('00000000-0000-4000-8000-000000000901', { term: 'x' }, [OWN])] });
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Doctor' })).toBeChecked();
    });
    expect(screen.getByRole('checkbox', { name: 'A1' })).not.toBeChecked();
  });

  it('does not preselect when switched off', async () => {
    await setup({
      entries: [entry('00000000-0000-4000-8000-000000000901', { term: 'x' }, [OWN])],
      preselect: false,
    });
    await screen.findByRole('checkbox', { name: 'Doctor' });
    expect(screen.getByRole('checkbox', { name: 'Doctor' })).not.toBeChecked();
  });

  it('warns strongly about the same entry, links it and asks to save anyway', async () => {
    const existingId = '00000000-0000-4000-8000-000000000901';
    const { user, entryRepository } = await setup({
      entries: [entry(existingId, { term: 'ab[xy]', translation: 'one' })],
    });

    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'ab[[xy]');

    const warning = await screen.findByRole('alert');
    expect(warning).toHaveTextContent('You already have this entry:');
    expect(within(warning).getByRole('link')).toHaveAttribute('href', `/entries/${existingId}`);

    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'two');
    await user.click(screen.getByRole('button', { name: 'Save anyway' }));

    await waitFor(async () => {
      expect(await entryRepository.list()).toHaveLength(2);
    });
  });

  it('hints lightly at a similar entry without blocking', async () => {
    const existingId = '00000000-0000-4000-8000-000000000901';
    const { user } = await setup({
      entries: [entry(existingId, { term: 'cd', translation: 'water' })],
    });

    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'Water');

    const hint = await screen.findByText('Similar entries you already have:');
    expect(hint.closest('[role="status"]')).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('keeps categories the learner picked before the preselection arrived', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save(entry('00000000-0000-4000-8000-000000000901', { term: 'x' }, [OWN]));
    const categoryRepository = createInMemoryCategoryRepository();
    await categoryRepository.save(category(LEVEL_A1, 'A1', 'Level', 'system'));
    await categoryRepository.save(category(OWN, 'Doctor', 'Topic', 'own'));
    let release: () => void = () => undefined;
    const services = createTestServices({ entryRepository, categoryRepository });
    const recent = services.getRecentCategoryIds;
    services.getRecentCategoryIds = async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return recent();
    };
    const user = userEvent.setup();
    renderApp({ path: '/entries/new', services });

    await user.click(await screen.findByRole('checkbox', { name: 'A1' }));
    release();

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'A1' })).toBeChecked();
    });
    expect(screen.getByRole('checkbox', { name: 'Doctor' })).not.toBeChecked();
  });

  it('says when the data cannot be loaded', async () => {
    const categoryRepository = createInMemoryCategoryRepository();
    categoryRepository.list = () => Promise.reject(new Error('storage unavailable'));
    renderApp({ path: '/entries/new', services: createTestServices({ categoryRepository }) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your data.');
  });
});

describe('NewEntryPage card types', () => {
  const forward = () => screen.getByRole('checkbox', { name: 'Word forward' });
  const backward = () => screen.getByRole('checkbox', { name: 'Word backward' });

  async function fillAndSave(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByRole('textbox', { name: 'Term (required)' }), 'aqua');
    await user.type(screen.getByRole('textbox', { name: 'Translation (required)' }), 'Wasser');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('status');
  }

  async function savedCardTypes(
    entryRepository: ReturnType<typeof createInMemoryEntryRepository>,
    cardRepository: ReturnType<typeof createInMemoryCardRepository>,
  ) {
    const [saved] = await entryRepository.list();
    const cards = await cardRepository.listByEntry(saved?.id ?? '');
    return cards.map((card) => card.cardType).sort();
  }

  it('shows the directions of the module default and creates only the chosen ones', async () => {
    const { user, entryRepository, cardRepository } = await setup();
    const group = screen.getByRole('group', { name: 'Practice directions' });
    await waitFor(() => {
      expect(forward()).toBeChecked();
    });
    expect(backward()).toBeChecked();

    await user.click(within(group).getByRole('checkbox', { name: 'Word backward' }));
    await fillAndSave(user);

    expect(await savedCardTypes(entryRepository, cardRepository)).toEqual(['word-forward']);
  });

  it('keeps the last direction and explains why', async () => {
    const { user } = await setup();
    await waitFor(() => {
      expect(backward()).toBeChecked();
    });

    await user.click(backward());

    expect(forward()).toBeChecked();
    expect(forward()).toBeDisabled();
    expect(screen.getByText('An entry needs at least one direction.')).toBeInTheDocument();
  });

  it('starts with the setting per entry type', async () => {
    await setup({ cardTypeDefaults: { word: ['word-backward'] } });
    await waitFor(() => {
      expect(backward()).toBeChecked();
    });
    expect(forward()).not.toBeChecked();
  });

  it('follows the rule of a chosen category until the learner changes the directions', async () => {
    const ruled = {
      ...category(JAPANESE, 'N2', 'Level', 'own'),
      cardTypes: { word: ['word-forward'] },
    };
    const { user, entryRepository, cardRepository } = await setup({
      preselect: false,
      extraCategories: [ruled],
    });
    await waitFor(() => {
      expect(backward()).toBeChecked();
    });

    await user.click(screen.getByRole('checkbox', { name: 'N2' }));
    await waitFor(() => {
      expect(backward()).not.toBeChecked();
    });
    await user.click(backward());
    await user.click(screen.getByRole('checkbox', { name: 'N2' }));
    await user.click(screen.getByRole('checkbox', { name: 'N2' }));
    await fillAndSave(user);

    expect(await savedCardTypes(entryRepository, cardRepository)).toEqual([
      'word-backward',
      'word-forward',
    ]);
  });

  it('hides the choice for an entry type with a single direction', async () => {
    const { user } = await setup();
    await user.click(screen.getByRole('radio', { name: 'Symbol' }));
    expect(screen.queryByRole('group', { name: 'Practice directions' })).not.toBeInTheDocument();
  });
});
