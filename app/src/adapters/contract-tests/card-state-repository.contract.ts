import { describe, expect, it } from 'vitest';
import type { CardStateRepository } from '../../application/ports/card-state-repository';
import { makeCardState, uuid } from './fixtures';

export function describeCardStateRepositoryContract(
  create: () => CardStateRepository | Promise<CardStateRepository>,
): void {
  describe('CardStateRepository contract', () => {
    it('returns undefined for a card without state', async () => {
      const repository = await create();
      expect(await repository.get(uuid(1))).toBeUndefined();
    });

    it('saves and reads the state of a card', async () => {
      const repository = await create();
      const state = makeCardState(1);
      await repository.save(state);
      expect(await repository.get(uuid(1))).toEqual(state);
    });

    it('replaces the state of the same card', async () => {
      const repository = await create();
      await repository.save(makeCardState(1));
      await repository.save(makeCardState(1, { reps: 2, phase: 'learning' }));
      expect(await repository.get(uuid(1))).toMatchObject({ reps: 2, phase: 'learning' });
    });

    it('keeps the states of different cards apart', async () => {
      const repository = await create();
      await repository.save(makeCardState(1));
      await repository.save(makeCardState(2, { reps: 5 }));
      expect((await repository.get(uuid(1)))?.reps).toBe(1);
      expect((await repository.get(uuid(2)))?.reps).toBe(5);
    });

    it('lists all states', async () => {
      const repository = await create();
      expect(await repository.list()).toEqual([]);
      await repository.save(makeCardState(1));
      await repository.save(makeCardState(2, { reps: 5 }));
      const listed = (await repository.list()).toSorted((a, b) => a.cardId.localeCompare(b.cardId));
      expect(listed).toEqual([makeCardState(1), makeCardState(2, { reps: 5 })]);
    });

    it('does not share objects with the caller', async () => {
      const repository = await create();
      const state = makeCardState(1);
      await repository.save(state);
      state.reps = 99;
      expect((await repository.get(uuid(1)))?.reps).toBe(1);
    });
  });
}
