import type { LanguageModule } from '../../domain/language-module';
import type { LanguagePair } from '../../domain/record';
import type { CategoryRepository } from '../ports/category-repository';
import type { Clock } from '../ports/clock';
import type { EntryRepository } from '../ports/entry-repository';
import type { IdGenerator } from '../ports/id-generator';

export interface CategoryDependencies {
  categoryRepository: CategoryRepository;
  entryRepository: EntryRepository;
  clock: Clock;
  idGenerator: IdGenerator;
  /** Owner of new records; the composition root passes `LOCAL_USER_ID` until accounts exist. */
  userId: string;
  languagePair: LanguagePair;
  /** System categories match by their translated names too. */
  languageModule: LanguageModule;
}
