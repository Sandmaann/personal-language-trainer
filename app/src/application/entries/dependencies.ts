import type { RubySegment } from '../../domain/language-extensions';
import type { LanguageModule } from '../../domain/language-module';
import type { LanguagePair } from '../../domain/record';
import type { CardRepository } from '../ports/card-repository';
import type { Clock } from '../ports/clock';
import type { EntryRepository } from '../ports/entry-repository';
import type { IdGenerator } from '../ports/id-generator';

export interface EntryDependencies {
  entryRepository: EntryRepository;
  cardRepository: CardRepository;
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
