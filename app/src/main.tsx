import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppDatabase } from './adapters/dexie/database';
import { createDexieSettingsRepository } from './adapters/dexie/settings-repository';
import { createSystemClock } from './adapters/system/clock';
import { createCryptoIdGenerator } from './adapters/system/id-generator';
import type { SettingsDependencies } from './application/settings/dependencies';
import { updateSettings } from './application/settings/update-settings';
import { watchSettings } from './application/settings/watch-settings';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from './domain/record';
import { App } from './ui/App';
import { ServicesProvider, type AppServices } from './ui/services-context';

// Composition root: the only place that knows the concrete adapters.
const db = new AppDatabase();
const settingsDependencies: SettingsDependencies = {
  settingsRepository: createDexieSettingsRepository(db),
  clock: createSystemClock(),
  idGenerator: createCryptoIdGenerator(),
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
};
const services: AppServices = {
  watchSettings: (observer) => watchSettings(settingsDependencies, observer),
  updateSettings: (input) => updateSettings(settingsDependencies, input),
};

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root is missing in index.html');
}

createRoot(container).render(
  <StrictMode>
    <ServicesProvider services={services}>
      <App />
    </ServicesProvider>
  </StrictMode>,
);
