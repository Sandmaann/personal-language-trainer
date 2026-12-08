import type { Settings } from '../../domain/settings';
import type { Observer, Unsubscribe } from './observer';

/** One settings record per user; `undefined` until the first save. */
export interface SettingsRepository {
  get: (userId: string) => Promise<Settings | undefined>;
  /** Inserts or replaces the settings of `settings.userId`. */
  save: (settings: Settings) => Promise<void>;
  watch: (userId: string, observer: Observer<Settings | undefined>) => Unsubscribe;
}
