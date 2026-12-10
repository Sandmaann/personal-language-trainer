import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { KEY_ACTIONS } from '../../domain/key-bindings';
import { LOCAL_USER_ID } from '../../domain/record';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

async function setup() {
  const settingsRepository = createInMemorySettingsRepository();
  const services = createTestServices({ settingsRepository });
  const user = userEvent.setup();
  const view = renderApp({ path: '/settings/keyboard', services });
  await screen.findByRole('heading', { level: 1, name: 'Keyboard shortcuts' });
  await waitFor(() => {
    expect(changeButton('Rate Good')).toBeEnabled();
  });
  const stored = async () => (await settingsRepository.get(LOCAL_USER_ID))?.keyBindings;
  return { user, services, stored, view };
}

function changeButton(action: string) {
  return screen.getByRole('button', { name: `Change key for ${action}` });
}

function keyOf(action: string) {
  const row = changeButton(action).closest('li');
  if (!row) throw new Error(`No row for ${action}`);
  return row.querySelector('kbd')?.textContent;
}

describe('KeyboardSettingsPage', () => {
  it('is linked from the settings', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings' });

    await user.click(await screen.findByRole('link', { name: 'Change keyboard shortcuts' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Keyboard shortcuts' }),
    ).toBeInTheDocument();
  });

  it('lists every action with its current key', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    const services = createTestServices({ settingsRepository });
    await services.updateSettings({ keyBindings: { flip: 'v' } });
    renderApp({ path: '/settings/keyboard', services });

    expect(await screen.findAllByRole('button', { name: /^Change key for/ })).toHaveLength(
      KEY_ACTIONS.length,
    );
    await waitFor(() => {
      expect(keyOf('Flip card')).toBe('V');
    });
    expect(keyOf('Next help step')).toBe('Space');
    expect(keyOf('Show furigana')).toBe('F');
    expect(keyOf('Extra 1 (after flipping)')).toBe('E');
    expect(keyOf('Rate Good')).toBe('3');
    expect(keyOf("Don't know")).toBe('0');
    expect(keyOf('Undo last rating')).toBe('Z');
  });

  it('changes a key by pressing it', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Press the new key for Rate Good. Esc cancels.',
    );
    expect(changeButton('Rate Good')).toHaveTextContent('Press a key…');
    await user.keyboard('G');

    await waitFor(() => {
      expect(keyOf('Rate Good')).toBe('G');
    });
    expect(await stored()).toEqual({ rateGood: 'g' });
    expect(changeButton('Rate Good')).toHaveFocus();
    expect(changeButton('Rate Good')).toHaveTextContent('Change');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('works with the keyboard alone, also for Enter and Space', async () => {
    const { user, stored } = await setup();

    changeButton('Undo last rating').focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Backspace}');
    await waitFor(() => {
      expect(keyOf('Undo last rating')).toBe('Backspace');
    });
    await user.keyboard(' ');
    expect(changeButton('Undo last rating')).toHaveTextContent('Press a key…');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This key is already used for Flip card.',
    );
    expect(await stored()).toEqual({ undo: 'Backspace' });
  });

  it('does not start over when Space was the pressed key', async () => {
    const { user } = await setup();

    changeButton('Rate Good').focus();
    await user.keyboard(' ');
    await user.keyboard(' ');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This key is already used for Next help step.',
    );
    expect(screen.getByRole('button', { name: 'Swap keys' })).toHaveFocus();
  });

  it('offers to swap when the key is in use and saves nothing before the choice', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('z');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This key is already used for Undo last rating.',
    );
    expect(screen.getByRole('button', { name: 'Swap keys' })).toHaveFocus();
    expect(await stored()).toBeUndefined();

    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(keyOf('Rate Good')).toBe('Z');
    });
    expect(keyOf('Undo last rating')).toBe('3');
    expect(await stored()).toEqual({ rateGood: 'z', undo: '3' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(changeButton('Rate Good')).toHaveFocus();
  });

  it('keeps both keys when the swap is cancelled', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('z');
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(keyOf('Rate Good')).toBe('3');
    expect(await stored()).toBeUndefined();
    expect(changeButton('Rate Good')).toHaveFocus();
  });

  it('cancels a conflict with Esc', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('z');
    await screen.findByRole('alert');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('alert')).toBeNull();
    expect(changeButton('Rate Good')).toHaveFocus();
    expect(await stored()).toBeUndefined();
  });

  it('starts a change with Space after a conflict was cancelled', async () => {
    const { user } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('z');
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await user.keyboard(' ');

    expect(changeButton('Rate Good')).toHaveTextContent('Press a key…');
  });

  it('cancels with Esc or by leaving the button', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('{Escape}');
    expect(changeButton('Rate Good')).toHaveTextContent('Change');
    expect(changeButton('Rate Good')).toHaveFocus();

    await user.click(changeButton('Rate Good'));
    await user.tab();
    expect(changeButton('Rate Good')).toHaveTextContent('Change');
    expect(changeButton('Rate Easy')).toHaveFocus();
    await user.keyboard('x');

    expect(await stored()).toBeUndefined();
  });

  it('refuses keys that cannot be used and keeps waiting', async () => {
    const { user, stored } = await setup();

    await user.click(changeButton('Rate Good'));
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('status')).toHaveTextContent('This key cannot be used.');
    await user.keyboard('{Control>}g{/Control}');
    await user.keyboard('{Shift}');
    expect(changeButton('Rate Good')).toHaveTextContent('Press a key…');
    expect(await stored()).toBeUndefined();

    await user.keyboard('g');
    await waitFor(() => {
      expect(keyOf('Rate Good')).toBe('G');
    });
  });

  it('applies a changed key right away in the session', async () => {
    const { user, services, view } = await setup();
    await services.createEntry({
      entryType: 'word',
      fields: { term: 'alpha', translation: 'alpha (de)' },
      categoryIds: [],
    });
    await user.click(changeButton('Rate Good'));
    await user.keyboard('g');
    await waitFor(() => {
      expect(keyOf('Rate Good')).toBe('G');
    });
    view.unmount();

    renderApp({ path: '/learn', services });
    await screen.findByText('alpha');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('button', { name: /^Good/ })).toHaveAttribute(
      'aria-keyshortcuts',
      'G',
    );
    await user.keyboard('g');
    expect(await screen.findByRole('heading', { name: 'Well done' })).toBeInTheDocument();
  });

  it('restores the default keys', async () => {
    const { user, services, stored } = await setup();
    await services.updateSettings({ keyBindings: { rateGood: 'z', undo: '3', flip: 'v' } });
    await waitFor(() => {
      expect(keyOf('Flip card')).toBe('V');
    });

    await user.click(screen.getByRole('button', { name: 'Reset to defaults' }));

    await waitFor(() => {
      expect(keyOf('Flip card')).toBe('Enter');
    });
    expect(keyOf('Rate Good')).toBe('3');
    expect(keyOf('Undo last rating')).toBe('Z');
    expect(await stored()).toEqual({});
    expect(screen.getByRole('status')).toHaveTextContent('Default keys restored.');

    await user.click(changeButton('Rate Good'));
    expect(screen.getByRole('status')).toHaveTextContent('Press the new key for Rate Good.');
  });

  it('explains that shortcuts need a physical keyboard', async () => {
    await setup();

    expect(
      screen.getByText(/Shortcuts work with a physical keyboard/u, { selector: 'p' }),
    ).toBeInTheDocument();
  });

  it('says when a change cannot be saved', async () => {
    const { user, services } = await setup();
    services.updateSettings = () => Promise.reject(new Error('storage unavailable'));

    await user.click(changeButton('Rate Good'));
    await user.keyboard('g');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the setting.');
  });
});
