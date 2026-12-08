import { describe } from 'vitest';
import { describeEntryRepositoryContract } from '../contract-tests/entry-repository.contract';
import { createInMemoryEntryRepository } from './entry-repository';

describe('in-memory EntryRepository', () => {
  describeEntryRepositoryContract(createInMemoryEntryRepository);
});
