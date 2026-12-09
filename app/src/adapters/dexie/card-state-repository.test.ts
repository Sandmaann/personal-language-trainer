import { describe, expect, it } from 'vitest';
import { describeCardStateRepositoryContract } from '../contract-tests/card-state-repository.contract';
import { makeCardState, uuid } from '../contract-tests/fixtures';
import { createDexieCardStateRepository } from './card-state-repository';
import { createTestDatabase } from './test-database';

describe('Dexie CardStateRepository', () => {
  describeCardStateRepositoryContract(() => createDexieCardStateRepository(createTestDatabase()));

  it('treats an unreadable row as missing', async () => {
    const db = createTestDatabase();
    await db.cardStates.put({ ...makeCardState(1), phase: 'unknown' } as never);
    expect(await createDexieCardStateRepository(db).get(uuid(1))).toBeUndefined();
  });

  it('finds states by due date', async () => {
    const db = createTestDatabase();
    const repository = createDexieCardStateRepository(db);
    await repository.save(makeCardState(1, { due: '2026-12-12T08:00:00.000Z' }));
    await repository.save(makeCardState(2, { due: '2026-12-10T08:00:00.000Z' }));
    expect(
      await db.cardStates.where('due').belowOrEqual('2026-12-11T00:00:00.000Z').primaryKeys(),
    ).toEqual([uuid(2)]);
  });
});
