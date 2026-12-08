import { describe } from 'vitest';
import { describeSettingsRepositoryContract } from '../contract-tests/settings-repository.contract';
import { createDexieSettingsRepository } from './settings-repository';
import { createTestDatabase } from './test-database';

describe('Dexie SettingsRepository', () => {
  describeSettingsRepositoryContract(() => createDexieSettingsRepository(createTestDatabase()));
});
