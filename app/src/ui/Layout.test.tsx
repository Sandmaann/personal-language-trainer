import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from './testing/render';

describe('Layout', () => {
  it('shows the app name and the navigation in the page header', () => {
    renderApp();
    const header = screen.getByRole('banner');

    expect(within(header).getByText('Personal Language Trainer')).toBeInTheDocument();
    expect(within(header).getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
  });

  it('marks the Japanese app mark as decorative Japanese text', () => {
    renderApp();

    const mark = screen.getByText('学');
    expect(mark).toHaveAttribute('lang', 'ja');
    expect(mark).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps list semantics for the navigation links', () => {
    renderApp();
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' });

    expect(within(navigation).getAllByRole('listitem')).toHaveLength(2);
  });
});
