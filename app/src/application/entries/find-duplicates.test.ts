import { describe, expect, it } from 'vitest';
import { createInMemoryEntryRepository } from '../../adapters/in-memory/entry-repository';
import type { RubySegment } from '../../domain/language-extensions';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import { testEntry, testUuid } from '../testing/entries';
import { findDuplicates } from './find-duplicates';

/** `ab[xy]` → base `ab`, reading `xy`. */
const parseBrackets = (text: string): RubySegment[] =>
  [...text.matchAll(/([^[\]]+)\[([^\]]+)\]|([^[\]]+)/gu)].map((match) =>
    match[3] !== undefined
      ? { kind: 'text', text: match[3] }
      : { kind: 'ruby', base: match[1] ?? '', reading: match[2] ?? '' },
  );

async function setup(entries = [testEntry(1, { fields: { term: 'ab[xy]', translation: 'one' } })]) {
  const entryRepository = createInMemoryEntryRepository();
  for (const entry of entries) await entryRepository.save(entry);
  return {
    entryRepository,
    languageModule: createTestLanguageModule(),
    parseRubyText: parseBrackets,
  };
}

describe('findDuplicates', () => {
  it('reports a strong match for the same main field with reading', async () => {
    const result = await findDuplicates(await setup(), {
      entryType: 'word',
      fields: { term: 'ab[xy]', translation: 'two' },
    });
    expect(result).toEqual({ matches: [{ entryId: testUuid(1), level: 'strong' }] });
  });

  it('reports a light match for the same written form with another reading', async () => {
    const result = await findDuplicates(await setup(), {
      entryType: 'word',
      fields: { term: 'ab[zz]', translation: 'two' },
    });
    expect(result).toEqual({ matches: [{ entryId: testUuid(1), level: 'light' }] });
  });

  it('leaves out the entry being edited', async () => {
    const result = await findDuplicates(await setup(), {
      entryType: 'word',
      fields: { term: 'ab[xy]', translation: 'one' },
      excludeEntryId: testUuid(1),
    });
    expect(result).toEqual({ matches: [] });
  });

  it('finds nothing for an unknown entry type', async () => {
    const result = await findDuplicates(await setup(), {
      entryType: 'unknown',
      fields: { term: 'ab[xy]' },
    });
    expect(result).toEqual({ matches: [] });
  });

  it('throws on malformed input', async () => {
    await expect(
      findDuplicates(await setup(), { entryType: 'word', fields: {}, excludeEntryId: 'x' }),
    ).rejects.toThrow();
  });
});
