import {
  DEFAULT_SETTINGS_VALUES,
  settingsValuesSchema,
  type Settings,
  type SettingsValues,
} from '../../domain/settings';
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
  // Parsing keeps only the values; optional ones the learner never set stay absent.
  return settings ? settingsValuesSchema.parse(settings) : DEFAULT_SETTINGS_VALUES;
}
