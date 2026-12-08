import { describe } from 'vitest';
import { describeEntryRepositoryContract } from '../contract-tests/entry-repository.contract';
import { createDexieEntryRepository } from './entry-repository';
import { createTestDatabase } from './test-database';

describe('Dexie EntryRepository', () => {
  describeEntryRepositoryContract(() => createDexieEntryRepository(createTestDatabase()));
});
