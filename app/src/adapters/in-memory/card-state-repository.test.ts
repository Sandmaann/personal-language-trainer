import { describe } from 'vitest';
import { describeCardStateRepositoryContract } from '../contract-tests/card-state-repository.contract';
import { createInMemoryCardStateRepository } from './card-state-repository';

describe('in-memory CardStateRepository', () => {
  describeCardStateRepositoryContract(createInMemoryCardStateRepository);
});
