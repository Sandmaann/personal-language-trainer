import { describe } from 'vitest';
import { describeCategoryRepositoryContract } from '../contract-tests/category-repository.contract';
import { createInMemoryCategoryRepository } from './category-repository';

describe('in-memory CategoryRepository', () => {
  describeCategoryRepositoryContract(createInMemoryCategoryRepository);
});
