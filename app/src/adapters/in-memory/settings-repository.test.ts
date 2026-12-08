import { describe } from 'vitest';
import { describeSettingsRepositoryContract } from '../contract-tests/settings-repository.contract';
import { createInMemorySettingsRepository } from './settings-repository';

describe('in-memory SettingsRepository', () => {
  describeSettingsRepositoryContract(createInMemorySettingsRepository);
});
