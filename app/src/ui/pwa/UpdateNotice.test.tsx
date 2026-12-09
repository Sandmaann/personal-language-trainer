import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemoryAppUpdates } from '../../adapters/in-memory/app-updates';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

function renderWithUpdates(language: 'en' | 'de' = 'en') {
  const appUpdates = createInMemoryAppUpdates();
  renderApp({
    language,
    services: createTestServices(createInMemorySettingsRepository(), appUpdates),
  });
  return appUpdates;
}

describe('UpdateNotice', () => {
  it('stays hidden while there is no new version', () => {
    renderWithUpdates();

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('appears when a new version is ready', () => {
    const appUpdates = renderWithUpdates();

    act(() => {
      appUpdates.announce();
    });

    expect(screen.getByRole('status')).toHaveTextContent('A new version is ready.');
  });

  it('activates the new version only when the learner asks', async () => {
    const user = userEvent.setup();
    const appUpdates = renderWithUpdates();
    act(() => {
      appUpdates.announce();
    });
    expect(appUpdates.appliedCount).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Update' }));

    expect(appUpdates.appliedCount).toBe(1);
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled();
  });

  it('lets the learner try again when the update fails', async () => {
    const user = userEvent.setup();
    const appUpdates = createInMemoryAppUpdates();
    renderApp({
      services: {
        ...createTestServices(createInMemorySettingsRepository(), appUpdates),
        applyAppUpdate: () => Promise.reject(new Error('activation failed')),
      },
    });
    act(() => {
      appUpdates.announce();
    });

    await user.click(screen.getByRole('button', { name: 'Update' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled();
    });
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('hides on "Later" without updating', async () => {
    const user = userEvent.setup();
    const appUpdates = renderWithUpdates();
    act(() => {
      appUpdates.announce();
    });

    await user.click(screen.getByRole('button', { name: 'Later' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(appUpdates.appliedCount).toBe(0);
  });

  it('speaks German', () => {
    const appUpdates = renderWithUpdates('de');

    act(() => {
      appUpdates.announce();
    });

    expect(screen.getByRole('status')).toHaveTextContent('Eine neue Version ist bereit.');
    expect(screen.getByRole('button', { name: 'Aktualisieren' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Später' })).toBeInTheDocument();
  });
});
