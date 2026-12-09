import { DEFAULT_SETTINGS_VALUES, type Settings, type SettingsValues } from '../../domain/settings';
import type { Observer, Unsubscribe } from '../ports/observer';
import type { SettingsDependencies } from './dependencies';

export type WatchSettingsDependencies = Pick<SettingsDependencies, 'settingsRepository' | 'userId'>;

/** Emits the user's settings values, or the defaults while nothing has been saved. */
export function watchSettings(
  { settingsRepository, userId }: WatchSettingsDependencies,
  observer: Observer<SettingsValues>,
): Unsubscribe {
  return settingsRepository.watch(userId, {
    next: (settings) => {
      observer.next(toValues(settings));
    },
    error: observer.error,
  });
}

function toValues(settings: Settings | undefined): SettingsValues {
  if (!settings) return DEFAULT_SETTINGS_VALUES;
  const { uiLanguage, theme, keyBindings } = settings;
  return keyBindings ? { uiLanguage, theme, keyBindings } : { uiLanguage, theme };
}
