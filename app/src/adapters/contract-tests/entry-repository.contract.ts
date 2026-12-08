import { describe, expect, it } from 'vitest';
import type { EntryRepository } from '../../application/ports/entry-repository';
import { byId, makeEntry, uuid } from './fixtures';
import { observe, settle, untilLatest } from './observe';

export function describeEntryRepositoryContract(
  create: () => EntryRepository | Promise<EntryRepository>,
): void {
  describe('EntryRepository contract', () => {
    it('returns undefined for an unknown id', async () => {
      const repository = await create();
      expect(await repository.get(uuid(1))).toBeUndefined();
    });

    it('saves and reads an entry with media and provenance', async () => {
      const repository = await create();
      const entry = makeEntry(1, {
        provenance: {
          kind: 'import',
          source: 'JMdict',
          importedAt: '2026-12-08T09:00:00.000Z',
          licence: 'CC BY-SA 4.0',
        },
      });
      await repository.save(entry);
      expect(await repository.get(entry.id)).toEqual(entry);
    });

    it('replaces an entry saved with the same id', async () => {
      const repository = await create();
      await repository.save(makeEntry(1));
      const changed = makeEntry(1, { fields: { front: '火[ひ]', back: 'Feuer' } });
      await repository.save(changed);
      expect(await repository.list()).toEqual([changed]);
    });

    it('is not affected by mutating a saved object', async () => {
      const repository = await create();
      const entry = makeEntry(1);
      await repository.save(entry);
      entry.categoryIds.push(uuid(99));
      expect((await repository.get(entry.id))?.categoryIds).toEqual([]);
    });

    it('lists all entries', async () => {
      const repository = await create();
      await repository.save(makeEntry(2));
      await repository.save(makeEntry(1));
      expect(byId(await repository.list())).toEqual([makeEntry(1), makeEntry(2)]);
    });

    it('lists entries by any of their categories', async () => {
      const repository = await create();
      const levelN5 = uuid(10);
      const topicFood = uuid(11);
      await repository.save(makeEntry(1, { categoryIds: [levelN5, topicFood] }));
      await repository.save(makeEntry(2, { categoryIds: [topicFood] }));
      await repository.save(makeEntry(3));

      expect(byId(await repository.listByCategory(topicFood)).map((e) => e.id)).toEqual([
        uuid(1),
        uuid(2),
      ]);
      expect((await repository.listByCategory(levelN5)).map((e) => e.id)).toEqual([uuid(1)]);
      expect(await repository.listByCategory(uuid(12))).toEqual([]);
    });

    it('emits the current entries and again after a change', async () => {
      const repository = await create();
      await repository.save(makeEntry(1));
      const observed = observe(repository.watchAll);
      await untilLatest(observed, [makeEntry(1)]);

      await repository.save(makeEntry(2));
      await untilLatest(observed, [makeEntry(1), makeEntry(2)]);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('stops emitting after unsubscribe', async () => {
      const repository = await create();
      const observed = observe(repository.watchAll);
      await untilLatest(observed, []);
      observed.unsubscribe();
      const count = observed.values.length;

      await repository.save(makeEntry(1));
      await settle();
      expect(observed.values).toHaveLength(count);
    });
  });
}
