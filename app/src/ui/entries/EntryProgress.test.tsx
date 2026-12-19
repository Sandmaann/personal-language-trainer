import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import type { EntryProgressView } from '../../application/entries/get-entry-progress';
import type { UiLanguage } from '../../domain/ui-language';
import { createI18n } from '../i18n/i18n';
import { EntryProgress } from './EntryProgress';

const values = {
  status: 'learning',
  reviews: 3,
  successRate: 2 / 3,
  nextDue: '2026-12-20T08:00:00.000Z',
  dueToday: false,
} as const;

const progress: EntryProgressView = {
  ...values,
  cards: [
    {
      ...values,
      cardId: '00000000-0000-4000-8000-000000000001',
      cardType: 'word-forward',
      suspended: false,
      status: 'learned',
      reviews: 2,
      successRate: 1,
    },
    {
      cardId: '00000000-0000-4000-8000-000000000002',
      cardType: 'word-backward',
      suspended: true,
      status: 'learning',
      reviews: 1,
      successRate: 0,
      nextDue: '2026-12-10T08:00:00.000Z',
      dueToday: true,
    },
  ],
};

const LABELS: Record<string, string> = {
  'word-forward': 'Word forward',
  'word-backward': 'Word backward',
};

function renderProgress(view: EntryProgressView, language: UiLanguage = 'en') {
  render(
    <I18nextProvider i18n={createI18n(language)}>
      <EntryProgress progress={view} cardTypeLabel={(cardType) => LABELS[cardType] ?? cardType} />
    </I18nextProvider>,
  );
  return screen.getByRole('region', { name: language === 'de' ? 'Fortschritt' : 'Progress' });
}

function valueOf(container: HTMLElement, term: string): string | null | undefined {
  const dt = within(container).getAllByText(term, { selector: 'dt' })[0];
  return dt?.nextElementSibling?.textContent;
}

describe('EntryProgress', () => {
  it('shows the combined values of the entry', () => {
    const region = renderProgress(progress);
    const combined = region.querySelector('dl') as HTMLElement;
    expect(valueOf(combined, 'Status')).toBe('Learning');
    expect(valueOf(combined, 'Reviews')).toBe('3');
    expect(valueOf(combined, 'Known')).toBe('67 %');
    expect(valueOf(combined, 'Next review')).toBe('Dec 20, 2026');
  });

  it('keeps the details per direction closed until asked for', async () => {
    const region = renderProgress(progress);
    const details = region.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);

    await userEvent.click(within(region).getByText('Per direction'));
    expect(details.open).toBe(true);
    const forward = within(details).getByRole('heading', { name: 'Word forward' });
    const backward = within(details).getByRole('heading', { name: 'Word backward (paused)' });
    expect(valueOf(forward.parentElement as HTMLElement, 'Status')).toBe('Learned');
    expect(valueOf(forward.parentElement as HTMLElement, 'Known')).toBe('100 %');
    expect(valueOf(backward.parentElement as HTMLElement, 'Next review')).toBe('Today');
  });

  it('has no details for an entry with one direction', () => {
    const [first] = progress.cards;
    const region = renderProgress({ ...progress, cards: first ? [first] : [] });
    expect(region.querySelector('details')).toBeNull();
  });

  it('leaves out the rate and next review before the first rating', () => {
    const region = renderProgress({
      status: 'new',
      reviews: 0,
      successRate: null,
      nextDue: null,
      dueToday: false,
      cards: [],
    });
    expect(valueOf(region, 'Status')).toBe('Not studied yet');
    expect(valueOf(region, 'Reviews')).toBe('0');
    expect(within(region).queryByText('Known')).toBeNull();
    expect(within(region).queryByText('Next review')).toBeNull();
  });

  it('speaks the UI language', () => {
    const region = renderProgress(progress, 'de');
    expect(valueOf(region, 'Stand')).toBe('Wird gelernt');
    expect(within(region).getByText('Je Richtung')).toBeInTheDocument();
    expect(
      within(region).getByRole('heading', { name: 'Word backward (pausiert)', hidden: true }),
    ).toBeInTheDocument();
  });
});
