import type { LanguagePair } from '../../domain/record';
import type { Clock } from '../ports/clock';
import type { IdGenerator } from '../ports/id-generator';
import type { SettingsRepository } from '../ports/settings-repository';

export interface SettingsDependencies {
  settingsRepository: SettingsRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  /** Owner of the settings; the composition root passes `LOCAL_USER_ID` until accounts exist. */
  userId: string;
  /** Active language pair, stored on a newly created settings record. */
  languagePair: LanguagePair;
}
