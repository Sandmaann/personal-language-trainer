import {
  DEFAULT_SETTINGS_VALUES,
  settingsValuesSchema,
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
      if (!settings) {
        observer.next(DEFAULT_SETTINGS_VALUES);
        return;
      }
      // Parsing keeps only the values; optional ones the learner never set stay absent.
      const values = settingsValuesSchema.safeParse(settings);
      if (values.success) observer.next(values.data);
      else observer.error(values.error);
    },
    error: observer.error,
  });
}
