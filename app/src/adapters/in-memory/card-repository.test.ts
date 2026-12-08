import { describe } from 'vitest';
import { describeCardRepositoryContract } from '../contract-tests/card-repository.contract';
import { createInMemoryCardRepository } from './card-repository';

describe('in-memory CardRepository', () => {
  describeCardRepositoryContract(createInMemoryCardRepository);
});
