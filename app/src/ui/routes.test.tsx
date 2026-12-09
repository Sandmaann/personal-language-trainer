import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './testing/render';

describe('routes', () => {
  it('shows the start page in the main landmark', () => {
    renderApp();

    expect(screen.getByRole('main')).toContainElement(
      screen.getByRole('heading', { name: 'Welcome' }),
    );
  });

  it('navigates to the settings page through the main navigation', async () => {
    renderApp();
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' });

    act(() => {
      screen.getByRole('link', { name: 'Settings' }).click();
    });

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(navigation).toContainElement(screen.getByRole('link', { name: 'Settings' }));
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens the settings page directly', () => {
    renderApp({ path: '/settings' });

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });

  it('sends unknown paths to the start page', async () => {
    renderApp({ path: '/does-not-exist' });

    expect(await screen.findByRole('heading', { name: 'Welcome' })).toBeInTheDocument();
  });

  it('shows the navigation in German', () => {
    renderApp({ language: 'de' });

    expect(screen.getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Einstellungen' })).toBeInTheDocument();
  });

  it('opens the card preview in development', async () => {
    renderApp({ path: '/dev/card' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Cards' })).toBeInTheDocument();
  });

  it('opens the component overview in development', async () => {
    renderApp({ path: '/dev/components' });

    expect(await screen.findByRole('heading', { name: 'Component overview' })).toBeInTheDocument();
  });
});
