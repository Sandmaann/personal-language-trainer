import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createInMemoryCategoryRepository } from '../../adapters/in-memory/category-repository';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import { EMPTY_MEDIA } from '../../domain/entry';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { renderApp } from '../testing/render';
import { parseBrackets } from '../testing/ruby';
import { createTestServices } from '../testing/services';

const ENTRY_ID = '00000000-0000-4000-8000-000000000001';
const LEVEL_A1 = '8c1d6a0e-3f52-4b7a-9e21-5d4c3b2a1f01';
const record = {
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

async function renderEntry(path: string, language: 'en' | 'de' = 'en') {
  const entryRepository = createInMemoryEntryRepository();
  const categoryRepository = createInMemoryCategoryRepository();
  await entryRepository.save({
    ...record,
    id: ENTRY_ID,
    entryType: 'word',
    fields: { term: 'ab[xy]', translation: 'one', note: '' },
    categoryIds: [LEVEL_A1],
    media: EMPTY_MEDIA,
    provenance: { kind: 'manual' },
  });
  await categoryRepository.save({
    ...record,
    id: LEVEL_A1,
    name: 'A1',
    group: 'Level',
    kind: 'system',
    parentId: null,
  });
  renderApp({
    path,
    language,
    services: createTestServices({
      entryRepository,
      categoryRepository,
      parseRubyText: parseBrackets,
    }),
  });
}

describe('EntryPage', () => {
  it('shows the filled fields with readings and the categories', async () => {
    await renderEntry(`/entries/${ENTRY_ID}`);

    expect(await screen.findByRole('heading', { name: 'Word' })).toBeInTheDocument();
    expect(screen.getByText('xy').tagName).toBe('RT');
    expect(screen.getByText('one')).toBeInTheDocument();
    expect(screen.queryByText('Note')).toBeNull();
    expect(screen.getByText('Level: A1')).toBeInTheDocument();
  });

  it('uses module labels in the UI language', async () => {
    await renderEntry(`/entries/${ENTRY_ID}`, 'de');
    expect(await screen.findByRole('heading', { name: 'Wort' })).toBeInTheDocument();
    expect(screen.getByText('Niveau: A1')).toBeInTheDocument();
  });

  it.each(['00000000-0000-4000-8000-000000000999', 'nonsense'])(
    'says when entry %s does not exist',
    async (id) => {
      await renderEntry(`/entries/${id}`);
      expect(await screen.findByRole('heading', { name: 'Entry not found' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Add entry' })).toHaveAttribute(
        'href',
        '/entries/new',
      );
    },
  );

  it('shows brackets as text in a field without furigana', async () => {
    const entryRepository = createInMemoryEntryRepository();
    await entryRepository.save({
      ...record,
      id: ENTRY_ID,
      entryType: 'symbol',
      fields: { glyph: 'x[y]' },
      categoryIds: [],
      media: EMPTY_MEDIA,
      provenance: { kind: 'manual' },
    });
    renderApp({
      path: `/entries/${ENTRY_ID}`,
      services: createTestServices({ entryRepository, parseRubyText: parseBrackets }),
    });

    const glyph = await screen.findByText('x[y]');
    expect(glyph).toHaveAttribute('lang', 'ja');
    expect(document.querySelector('rt')).toBeNull();
  });

  it('says when the data cannot be loaded', async () => {
    const entryRepository = createInMemoryEntryRepository();
    entryRepository.get = () => Promise.reject(new Error('storage unavailable'));
    renderApp({ path: `/entries/${ENTRY_ID}`, services: createTestServices({ entryRepository }) });

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your data.');
  });
});
