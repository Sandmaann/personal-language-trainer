import { describe, expect, it } from 'vitest';
import type { CardRepository } from '../../application/ports/card-repository';
import { byId, makeCard, uuid } from './fixtures';
import { observe, settle, untilLatest } from './observe';

export function describeCardRepositoryContract(
  create: () => CardRepository | Promise<CardRepository>,
): void {
  describe('CardRepository contract', () => {
    it('returns undefined for an unknown id', async () => {
      const repository = await create();
      expect(await repository.get(uuid(1))).toBeUndefined();
    });

    it('saves and reads a card with its exercise variant', async () => {
      const repository = await create();
      const card = makeCard(1, { exerciseVariant: '2' });
      await repository.save(card);
      expect(await repository.get(card.id)).toEqual(card);
    });

    it('replaces a card saved with the same id', async () => {
      const repository = await create();
      await repository.save(makeCard(1));
      await repository.save(makeCard(1, { exerciseVariant: '3a' }));
      expect((await repository.get(uuid(1)))?.exerciseVariant).toBe('3a');
    });

    it('lists all cards', async () => {
      const repository = await create();
      expect(await repository.list()).toEqual([]);
      await repository.save(makeCard(1));
      await repository.save(makeCard(2));
      expect(byId(await repository.list())).toEqual([makeCard(1), makeCard(2)]);
    });

    it('lists the cards of an entry', async () => {
      const repository = await create();
      const entryA = uuid(100);
      await repository.save(makeCard(1, { entryId: entryA }));
      await repository.save(makeCard(2, { entryId: entryA, exerciseVariant: '2' }));
      await repository.save(makeCard(3, { entryId: uuid(101) }));

      expect(byId(await repository.listByEntry(entryA)).map((c) => c.id)).toEqual([
        uuid(1),
        uuid(2),
      ]);
      expect(await repository.listByEntry(uuid(102))).toEqual([]);
    });

    it('emits the current cards and again after a change', async () => {
      const repository = await create();
      const observed = observe(repository.watchAll);
      await untilLatest(observed, []);

      await repository.save(makeCard(1));
      await untilLatest(observed, [makeCard(1)]);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('stops emitting after unsubscribe', async () => {
      const repository = await create();
      const observed = observe(repository.watchAll);
      await untilLatest(observed, []);
      observed.unsubscribe();
      const count = observed.values.length;

      await repository.save(makeCard(1));
      await settle();
      expect(observed.values).toHaveLength(count);
    });
  });
}
