import type { CardRepository } from '../ports/card-repository';
import type { CardStateRepository } from '../ports/card-state-repository';
import type { Clock } from '../ports/clock';
import type { EntryRepository } from '../ports/entry-repository';
import type { ReviewLog } from '../ports/review-log';
import type { SettingsRepository } from '../ports/settings-repository';

export interface SessionDependencies {
  cardRepository: CardRepository;
  cardStateRepository: CardStateRepository;
  entryRepository: EntryRepository;
  reviewLog: ReviewLog;
  settingsRepository: SettingsRepository;
  clock: Clock;
  userId: string;
}
