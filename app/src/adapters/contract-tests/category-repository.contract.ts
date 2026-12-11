import { describe, expect, it } from 'vitest';
import type { CategoryRepository } from '../../application/ports/category-repository';
import { byId, makeCategory, uuid } from './fixtures';
import { observe, settle, untilLatest } from './observe';

export function describeCategoryRepositoryContract(
  create: () => CategoryRepository | Promise<CategoryRepository>,
): void {
  describe('CategoryRepository contract', () => {
    it('returns undefined for an unknown id', async () => {
      const repository = await create();
      expect(await repository.get(uuid(1))).toBeUndefined();
    });

    it('saves and reads system and own categories', async () => {
      const repository = await create();
      const level = makeCategory(1);
      const own = makeCategory(2, { name: 'Lesson 12', group: null, kind: 'own' });
      await repository.save(level);
      await repository.save(own);
      expect(await repository.get(level.id)).toEqual(level);
      expect(byId(await repository.list())).toEqual([level, own]);
    });

    it('replaces a category saved with the same id', async () => {
      const repository = await create();
      await repository.save(makeCategory(1));
      await repository.save(makeCategory(1, { name: 'N4' }));
      expect(await repository.list()).toEqual([makeCategory(1, { name: 'N4' })]);
    });

    it('removes a category and ignores an unknown id', async () => {
      const repository = await create();
      await repository.save(makeCategory(1));
      await repository.save(makeCategory(2, { name: 'Lesson 12', group: null, kind: 'own' }));

      await repository.remove(uuid(2));
      await repository.remove(uuid(3));

      expect(await repository.get(uuid(2))).toBeUndefined();
      expect(await repository.list()).toEqual([makeCategory(1)]);
    });

    it('emits again after a removal', async () => {
      const repository = await create();
      await repository.save(makeCategory(1));
      const observed = observe(repository.watchAll);
      await untilLatest(observed, [makeCategory(1)]);

      await repository.remove(uuid(1));
      await untilLatest(observed, []);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('emits the current categories and again after a change', async () => {
      const repository = await create();
      const observed = observe(repository.watchAll);
      await untilLatest(observed, []);

      await repository.save(makeCategory(1));
      await untilLatest(observed, [makeCategory(1)]);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('stops emitting after unsubscribe', async () => {
      const repository = await create();
      const observed = observe(repository.watchAll);
      await untilLatest(observed, []);
      observed.unsubscribe();
      const count = observed.values.length;

      await repository.save(makeCategory(1));
      await settle();
      expect(observed.values).toHaveLength(count);
    });
  });
}
