import type { RubySegment } from '../../domain/language-extensions';
import type { LanguageModule } from '../../domain/language-module';
import type { LanguagePair } from '../../domain/record';
import type { CardRepository } from '../ports/card-repository';
import type { CategoryRepository } from '../ports/category-repository';
import type { Clock } from '../ports/clock';
import type { EntryRepository } from '../ports/entry-repository';
import type { IdGenerator } from '../ports/id-generator';
import type { SettingsRepository } from '../ports/settings-repository';

export interface EntryDependencies {
  entryRepository: EntryRepository;
  cardRepository: CardRepository;
  /** Categories and settings hold the card type rules for new entries (#54). */
  categoryRepository: CategoryRepository;
  settingsRepository: SettingsRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  /** Owner of new records; the composition root passes `LOCAL_USER_ID` until accounts exist. */
  userId: string;
  languagePair: LanguagePair;
  /** Validated language module of the target language (ADR 0007). */
  languageModule: LanguageModule;
  /** The module's ruby parser (ADR 0008), e.g. to compare written forms without readings. */
  parseRubyText: (text: string) => RubySegment[];
}
