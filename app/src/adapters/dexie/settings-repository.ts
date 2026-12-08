import type { SettingsRepository } from '../../application/ports/settings-repository';
import type { AppDatabase } from './database';
import { watchQuery } from './live';

export function createDexieSettingsRepository(db: AppDatabase): SettingsRepository {
  return {
    get: (userId) => db.settings.get(userId),
    save: async (settings) => {
      await db.settings.put(settings);
    },
    watch: (userId, observer) => watchQuery(() => db.settings.get(userId), observer),
  };
}
