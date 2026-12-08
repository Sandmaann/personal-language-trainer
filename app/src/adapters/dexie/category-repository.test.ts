import { describe } from 'vitest';
import { describeCategoryRepositoryContract } from '../contract-tests/category-repository.contract';
import { createDexieCategoryRepository } from './category-repository';
import { createTestDatabase } from './test-database';

describe('Dexie CategoryRepository', () => {
  describeCategoryRepositoryContract(() => createDexieCategoryRepository(createTestDatabase()));
});
