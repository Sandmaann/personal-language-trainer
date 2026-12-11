import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import type { Category } from '../../domain/category';
import { EMPTY_MEDIA, type Entry } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import type { UiLanguage } from '../../domain/ui-language';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const BASICS = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f02';
const DOCTOR = '00000000-0000-4000-8000-000000000101';
const FOOD = '00000000-0000-4000-8000-000000000102';
const COOKING = '00000000-0000-4000-8000-000000000103';

const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function category(id: string, name: string, group: string | null, kind: Category['kind']) {
  return { ...record, id, name, group, kind, parentId: null } satisfies Category;
}

function entry(n: number, categoryIds: string[]): Entry {
  return {
    ...record,
    id: `00000000-0000-4000-8000-00000000000${String(n)}`,
    entryType: 'word',
    fields: { term: `term ${String(n)}`, translation: 'x' },
    categoryIds,
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  };
}

async function setup(language: UiLanguage = 'en') {
  const categoryRepository = createInMemoryCategoryRepository();
  const entryRepository = createInMemoryEntryRepository();
  await categoryRepository.save(category(LEVEL_A1, 'A1', 'Level', 'system'));
  await categoryRepository.save(category(BASICS, 'Basics', null, 'system'));
  await categoryRepository.save(category(DOCTOR, 'Doctor', 'Topic', 'own'));
  await categoryRepository.save(category(FOOD, 'Food', 'Topic', 'own'));
  await categoryRepository.save(category(COOKING, '料理', null, 'own'));
  await entryRepository.save(entry(1, [DOCTOR, LEVEL_A1]));
  await entryRepository.save(entry(2, [DOCTOR]));
  await entryRepository.save(entry(3, [FOOD]));
  const services = createTestServices({
    categoryRepository,
    entryRepository,
    isTargetScript: (text) => text === '料理',
  });
  const user = userEvent.setup();
  renderApp({ path: '/settings/categories', services, language });
  await screen.findByRole('heading', { level: 1 });
  return { user, services, categoryRepository, entryRepository };
}

function row(name: RegExp | string) {
  const item = screen.getByText(name, { selector: 'span' }).closest('li');
  if (!item) throw new Error(`No row for ${String(name)}`);
  return item;
}

describe('CategorySettingsPage', () => {
  it('is linked from the settings', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings' });

    await user.click(await screen.findByRole('link', { name: 'Manage categories' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Categories' }),
    ).toBeInTheDocument();
  });

  it('lists own categories with their entries and system categories without delete', async () => {
    await setup();

    const own = screen.getByRole('region', { name: 'Your categories' });
    await within(own).findByText('Topic: Doctor');
    expect(row('Topic: Doctor')).toHaveTextContent('2 entries');
    expect(row('Topic: Food')).toHaveTextContent('1 entry');
    expect(within(own).getByRole('button', { name: 'Delete Topic: Doctor' })).toBeInTheDocument();

    const system = screen.getByRole('region', { name: 'Categories from the language module' });
    expect(within(system).getByText('Level: A1')).toBeInTheDocument();
    expect(within(system).queryByRole('button', { name: /^Delete/ })).toBeNull();
    expect(within(system).queryByRole('button', { name: /^Rename/ })).toBeNull();
  });

  it('shows system categories translated and own ones as entered', async () => {
    await setup('de');

    expect(await screen.findByText('Niveau: A1')).toBeInTheDocument();
    expect(screen.getByText('Topic: Doctor')).toBeInTheDocument();
    expect(screen.getByText('料理')).toHaveAttribute('lang', 'xx');
    expect(screen.getByText('Topic: Doctor')).not.toHaveAttribute('lang');
  });

  it('renames an own category', async () => {
    const { user, categoryRepository } = await setup();
    await user.click(await screen.findByRole('button', { name: 'Rename Topic: Doctor' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename category' });
    const name = within(dialog).getByRole('textbox', { name: 'New name' });
    expect(name).toHaveValue('Topic: Doctor');

    await user.clear(name);
    await user.type(name, 'Topic: Health{Enter}');

    expect(await screen.findByRole('status')).toHaveTextContent('Category renamed.');
    expect(await screen.findByText('Topic: Health')).toBeInTheDocument();
    expect(await categoryRepository.get(DOCTOR)).toMatchObject({ group: 'Topic', name: 'Health' });
  });

  it('refuses a name that exists and points to merging', async () => {
    const { user, categoryRepository } = await setup();
    await user.click(await screen.findByRole('button', { name: 'Rename Topic: Doctor' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename category' });
    const name = within(dialog).getByRole('textbox', { name: 'New name' });

    await user.clear(name);
    await user.type(name, 'topic: food');
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }));

    expect(
      await within(dialog).findByText(/A category with this name already exists/u),
    ).toBeInTheDocument();
    expect(await categoryRepository.get(DOCTOR)).toMatchObject({ name: 'Doctor' });
  });

  it('merges an own category into another one', async () => {
    const { user, categoryRepository, entryRepository } = await setup();
    await user.click(await screen.findByRole('button', { name: 'Merge Topic: Doctor' }));
    const dialog = screen.getByRole('dialog', { name: 'Merge "Topic: Doctor"' });
    expect(dialog).toHaveTextContent(
      'The 2 entries in "Topic: Doctor" get the category you choose.',
    );
    expect(within(dialog).queryByRole('radio', { name: 'Topic: Doctor' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Merge' })).toBeDisabled();

    await user.click(within(dialog).getByRole('radio', { name: 'Topic: Food' }));
    await user.click(within(dialog).getByRole('button', { name: 'Merge' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Categories merged.');
    await waitFor(() => {
      expect(row('Topic: Food')).toHaveTextContent('3 entries');
    });
    expect(screen.queryByText('Topic: Doctor')).toBeNull();
    expect(await categoryRepository.get(DOCTOR)).toBeUndefined();
    expect((await entryRepository.list()).map((saved) => saved.categoryIds)).toEqual([
      [LEVEL_A1, FOOD],
      [FOOD],
      [FOOD],
    ]);
  });

  it('deletes only after a confirmation with the number of entries, and keeps them', async () => {
    const { user, categoryRepository, entryRepository } = await setup();
    await user.click(await screen.findByRole('button', { name: 'Delete Topic: Doctor' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete "Topic: Doctor"?' });
    expect(dialog).toHaveTextContent('2 entries lose this category. The entries themselves stay.');

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await categoryRepository.get(DOCTOR)).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Delete Topic: Doctor' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete "Topic: Doctor"?' })).getByRole('button', {
        name: 'Delete',
      }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent('Category deleted.');
    expect(await categoryRepository.get(DOCTOR)).toBeUndefined();
    expect(await entryRepository.list()).toHaveLength(3);
    expect((await entryRepository.list())[0]?.categoryIds).toEqual([LEVEL_A1]);
  });

  it('returns focus to the opening button, or to the heading when the row is gone', async () => {
    const { user } = await setup();
    const rename = await screen.findByRole('button', { name: 'Rename Topic: Doctor' });
    await user.click(rename);
    await user.keyboard('{Escape}');
    expect(rename).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Delete Topic: Doctor' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Delete "Topic: Doctor"?' })).getByRole('button', {
        name: 'Delete',
      }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent('Category deleted.');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('clears a failed hide once a later change works', async () => {
    const { user, services } = await setup();
    const setCategoryHidden = services.setCategoryHidden;
    services.setCategoryHidden = () => Promise.reject(new Error('storage'));
    await user.click(await screen.findByRole('button', { name: 'Hide Level: A1' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That did not work.');

    services.setCategoryHidden = setCategoryHidden;
    await user.click(screen.getByRole('button', { name: 'Hide Level: A1' }));

    expect(await screen.findByRole('button', { name: 'Show Level: A1' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('hides a system category and shows it again', async () => {
    const { user, categoryRepository } = await setup();

    await user.click(await screen.findByRole('button', { name: 'Hide Level: A1' }));

    expect(await screen.findByRole('button', { name: 'Show Level: A1' })).toBeInTheDocument();
    expect(row('Level: A1')).toHaveTextContent('1 entry · hidden');
    expect(await categoryRepository.get(LEVEL_A1)).toMatchObject({ hidden: true });

    await user.click(screen.getByRole('button', { name: 'Show Level: A1' }));
    expect(await screen.findByRole('button', { name: 'Hide Level: A1' })).toBeInTheDocument();
    expect(await categoryRepository.get(LEVEL_A1)).not.toHaveProperty('hidden');
  });

  it('no longer offers a hidden category in the entry form', async () => {
    const { user, services, view } = await setupWithView();
    await user.click(await screen.findByRole('button', { name: 'Hide Level: A1' }));
    await screen.findByRole('button', { name: 'Show Level: A1' });
    view.unmount();

    renderApp({ path: '/entries/new', services });

    expect(await screen.findByRole('checkbox', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'A1' })).toBeNull();
  });

  it('says when there are no own categories yet', async () => {
    renderApp({ path: '/settings/categories' });

    expect(
      await screen.findByText('No own categories yet. You can add them while creating an entry.'),
    ).toBeInTheDocument();
  });

  it('says when the categories cannot be loaded', async () => {
    const services = createTestServices();
    services.listCategories = () => Promise.reject(new Error('storage unavailable'));
    renderApp({ path: '/settings/categories', services });

    expect(await screen.findByRole('alert')).toHaveTextContent('That did not work.');
  });
});

async function setupWithView() {
  const categoryRepository = createInMemoryCategoryRepository();
  await categoryRepository.save(category(LEVEL_A1, 'A1', 'Level', 'system'));
  await categoryRepository.save(category(BASICS, 'Basics', null, 'system'));
  const services = createTestServices({ categoryRepository });
  const user = userEvent.setup();
  const view = renderApp({ path: '/settings/categories', services });
  return { user, services, view };
}
