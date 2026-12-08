import type { SettingsRepository } from '../../application/ports/settings-repository';
import type { Settings } from '../../domain/settings';
import { createInMemoryStore } from './store';

export function createInMemorySettingsRepository(): SettingsRepository {
  const store = createInMemoryStore<Settings>((settings) => settings.userId);
  return {
    get: (userId) => Promise.resolve(store.get(userId)),
    save: (settings) => {
      store.put(settings);
      return Promise.resolve();
    },
    watch: (userId, observer) => store.watch(() => store.get(userId), observer),
  };
}
