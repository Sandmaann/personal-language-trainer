import { createInMemoryAppUpdates } from '../../adapters/in-memory/app-updates';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { AppUpdates } from '../../application/ports/app-updates';
import type { SettingsRepository } from '../../application/ports/settings-repository';
import { updateSettings } from '../../application/settings/update-settings';
import { watchSettings } from '../../application/settings/watch-settings';
import { plainRubyText } from '../../domain/language-extensions';
import { previewNextDue } from '../../application/reviews/preview-next-due';
import type { Scheduler } from '../../domain/scheduling';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { createScheduler } from '../../domain/scheduling';
import { createTestLanguageModule } from '../../domain/testing/language-module';
import type { AppServices } from '../services-context';

// One real scheduler for all component tests; creating it is pure and takes milliseconds.
const testScheduler = createScheduler();

/** The app's use cases wired to in-memory adapters, like main.tsx does with Dexie. */
export function createTestServices(
  settingsRepository: SettingsRepository = createInMemorySettingsRepository(),
  appUpdates: AppUpdates = createInMemoryAppUpdates(),
  scheduler: Promise<Scheduler> = testScheduler,
): AppServices {
  const dependencies = {
    settingsRepository,
    clock: createFixedClock(),
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
  };
  return {
    watchSettings: (observer) => watchSettings(dependencies, observer),
    updateSettings: (input) => updateSettings(dependencies, input),
    watchAppUpdate: (observer) => appUpdates.watch(observer),
    applyAppUpdate: () => appUpdates.apply(),
    // The UI may not import modules; tests that need readings pass their own parser.
    parseRubyText: plainRubyText,
    languageModule: createTestLanguageModule(),
    previewNextDue: (input) => previewNextDue({ clock: dependencies.clock, scheduler }, input),
  };
}
