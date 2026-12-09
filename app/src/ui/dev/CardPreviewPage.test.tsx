import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { LanguageModule } from '../../domain/language-module';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { renderApp } from '../testing/render';
import { createTestServices } from '../testing/services';

/** The sample entries are Japanese; this stand-in module only knows their entry type names. */
function moduleForSamples(): LanguageModule {
  const base = createTestLanguageModule();
  const field = (id: string) => ({
    id,
    label: { en: id },
    required: false,
    language: 'source' as const,
    furigana: false,
  });
  return {
    ...base,
    entryTypes: [
      { id: 'vocabulary', label: { en: 'Vocabulary' }, fields: [field('word'), field('meaning')] },
    ],
    cardTypes: [
      {
        id: 'vocabulary-test',
        entryType: 'vocabulary',
        label: { en: 'Vocabulary test' },
        exerciseVariant: '1',
        stages: [
          { kind: 'question', fields: [{ field: 'word', furigana: false }] },
          { kind: 'answer', fields: [{ field: 'meaning', furigana: false }] },
        ],
      },
    ],
  };
}

describe('CardPreviewPage', () => {
  it('shows the sample cards one at a time and reports the help used', async () => {
    const user = userEvent.setup();
    renderApp({
      path: '/dev/card',
      services: { ...createTestServices(), languageModule: moduleForSamples() },
    });

    expect(await screen.findByText(/Card 1 of 2: vocabulary-test/)).toBeInTheDocument();
    expect(screen.getByText('Not flipped yet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Flip/ }));
    expect(screen.getByText('Help stages used: 0')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next card' }));
    expect(screen.getByText(/Card 2 of 2/)).toBeInTheDocument();
    expect(screen.getByText('Not flipped yet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous card' }));
    expect(screen.getByText(/Card 1 of 2/)).toBeInTheDocument();
  });

  it('says so when the module has no card for the sample entries', async () => {
    renderApp({ path: '/dev/card' });

    expect(await screen.findByText(/No sample cards/)).toBeInTheDocument();
  });
});
