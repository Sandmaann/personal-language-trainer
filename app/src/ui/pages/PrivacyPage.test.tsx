import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../testing/render';

describe('PrivacyPage', () => {
  it('explains what stays local, what may be sent, and that nothing tracks', async () => {
    renderApp({ path: '/settings/privacy' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'What stays on this device' })).toHaveTextContent(
      'entries, cards, your review history and your settings',
    );
    expect(screen.getByRole('region', { name: 'What may be sent, and when' })).toHaveTextContent(
      'Right now, nothing.',
    );
    expect(screen.getByRole('region', { name: 'No tracking' })).toBeInTheDocument();
  });

  it('has room for optional consents, none of them active', async () => {
    renderApp({ path: '/settings/privacy' });

    const consents = await screen.findByRole('region', { name: 'Optional data sharing' });
    expect(consents).toHaveTextContent('There is nothing to agree to yet.');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('is reachable from the settings and leads back', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings' });

    await user.click(await screen.findByRole('link', { name: 'Privacy' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Back to settings' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
  });

  it('speaks German', async () => {
    renderApp({ path: '/settings/privacy', language: 'de' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Datenschutz' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Kein Tracking' })).toBeInTheDocument();
  });
});
