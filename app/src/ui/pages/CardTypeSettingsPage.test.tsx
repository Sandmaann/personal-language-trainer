import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { Category } from '../../domain/category';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const COOKING = '00000000-0000-4000-8000-000000000103';
const HIDDEN = '00000000-0000-4000-8000-000000000104';

const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function category(id: string, name: string, overrides: Partial<Category> = {}): Category {
  return { ...record, id, name, group: null, kind: 'own', parentId: null, ...overrides };
}

async function setup(categories: Category[] = []) {
  const categoryRepository = createInMemoryCategoryRepository();
  const settingsRepository = createInMemorySettingsRepository();
  await categoryRepository.save(category(LEVEL_A1, 'A1', { group: 'Level', kind: 'system' }));
  await categoryRepository.save(category(COOKING, '料理'));
  for (const extra of categories) await categoryRepository.save(extra);
  const services = createTestServices({
    categoryRepository,
    settingsRepository,
    isTargetScript: (text) => text === '料理',
  });
  const user = userEvent.setup();
  renderApp({ path: '/settings/card-types', services });
  await screen.findByRole('heading', { level: 1, name: 'Practice directions' });
  const section = await screen.findByRole('region', { name: 'Word' });
  return { user, section, categoryRepository, settingsRepository };
}

const storedSettings = async (repository: ReturnType<typeof createInMemorySettingsRepository>) =>
  (await repository.get(LOCAL_USER_ID))?.cardTypeDefaults;

describe('CardTypeSettingsPage', () => {
  it('lists only entry types with a choice, starting with the module default', async () => {
    const { section } = await setup();

    expect(screen.queryByRole('region', { name: 'Symbol' })).not.toBeInTheDocument();
    const defaults = within(section).getByRole('group', { name: 'For all entries of this type' });
    expect(within(defaults).getByRole('checkbox', { name: 'Word forward' })).toBeChecked();
    expect(within(defaults).getByRole('checkbox', { name: 'Word backward' })).toBeChecked();
  });

  it('stores the default per entry type and forgets it once it matches the module', async () => {
    const { user, section, settingsRepository } = await setup();
    const defaults = within(section).getByRole('group', { name: 'For all entries of this type' });

    await user.click(within(defaults).getByRole('checkbox', { name: 'Word backward' }));
    await waitFor(async () => {
      expect(await storedSettings(settingsRepository)).toEqual({ word: ['word-forward'] });
    });
    expect(within(defaults).getByRole('checkbox', { name: 'Word backward' })).not.toBeChecked();

    await user.click(within(defaults).getByRole('checkbox', { name: 'Word backward' }));
    await waitFor(async () => {
      expect(await storedSettings(settingsRepository)).toBeUndefined();
    });
  });

  it('adds a rule for a category with the current default, changes and removes it', async () => {
    const { user, section, categoryRepository } = await setup();
    const picker = within(section).getByRole('combobox', { name: 'New rule for Word' });
    expect(within(picker).getByRole('option', { name: '料理' })).toHaveAttribute('lang', 'xx');

    await user.selectOptions(picker, LEVEL_A1);
    await user.click(within(section).getByRole('button', { name: 'Add rule' }));

    const rule = await within(section).findByRole('group', { name: 'Level: A1' });
    expect(within(rule).getByRole('checkbox', { name: 'Word forward' })).toBeChecked();
    expect(within(picker).queryByRole('option', { name: 'Level: A1' })).not.toBeInTheDocument();

    await user.click(within(rule).getByRole('checkbox', { name: 'Word forward' }));
    await waitFor(async () => {
      expect((await categoryRepository.get(LEVEL_A1))?.cardTypes).toEqual({
        word: ['word-backward'],
      });
    });

    await user.click(
      within(section).getByRole('button', { name: 'Remove the rule for Level: A1' }),
    );
    await waitFor(() => {
      expect(within(section).queryByRole('group', { name: 'Level: A1' })).not.toBeInTheDocument();
    });
    expect((await categoryRepository.get(LEVEL_A1))?.cardTypes).toBeUndefined();
  });

  it('shows existing rules and does not offer hidden categories for new ones', async () => {
    const { section } = await setup([
      category(HIDDEN, 'Hidden', { kind: 'system', hidden: true }),
      category('00000000-0000-4000-8000-000000000105', 'N2', {
        group: 'Level',
        cardTypes: { word: ['word-forward'] },
      }),
    ]);

    const rule = await within(section).findByRole('group', { name: 'Level: N2' });
    expect(within(rule).getByRole('checkbox', { name: 'Word forward' })).toBeChecked();
    expect(within(rule).getByRole('checkbox', { name: 'Word forward' })).toBeDisabled();
    expect(within(rule).getByRole('checkbox', { name: 'Word backward' })).not.toBeChecked();
    const picker = within(section).getByRole('combobox', { name: 'New rule for Word' });
    expect(within(picker).queryByRole('option', { name: 'Hidden' })).not.toBeInTheDocument();
  });

  it('says so when no entry type has a choice', async () => {
    const languageModule = createTestLanguageModule();
    languageModule.cardTypes = languageModule.cardTypes.filter(
      (type) => type.id !== 'word-backward',
    );
    renderApp({ path: '/settings/card-types', services: createTestServices({ languageModule }) });
    expect(
      await screen.findByText(
        'Every entry type has only one direction, so there is nothing to choose.',
      ),
    ).toBeInTheDocument();
  });

  it('is linked from the settings page', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings', services: createTestServices() });
    await user.click(
      await screen.findByRole('link', { name: 'Choose practice directions for new entries' }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Practice directions' }),
    ).toBeInTheDocument();
  });
});
