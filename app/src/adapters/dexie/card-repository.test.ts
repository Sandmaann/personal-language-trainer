import { describe } from 'vitest';
import { describeCardRepositoryContract } from '../contract-tests/card-repository.contract';
import { createDexieCardRepository } from './card-repository';
import { createTestDatabase } from './test-database';

describe('Dexie CardRepository', () => {
  describeCardRepositoryContract(() => createDexieCardRepository(createTestDatabase()));
});
