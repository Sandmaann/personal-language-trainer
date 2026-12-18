import type { Card } from './card';
import type { Entry } from './entry';
import { cardTypesForEntryType, isCreatedByDefault, type LanguageModule } from './language-module';
import type { Uuid } from './record';

/**
 * One card per card type of the entry's type that is created by default (SPEC §6). Cards share owner, language pair and
 * creation time with their entry; IDs come from the caller, so the domain stays free of side
 * effects.
 */
export function createCardsForEntry(
  module: LanguageModule,
  entry: Entry,
  newId: () => Uuid,
): Card[] {
  return cardTypesForEntryType(module, entry.entryType)
    .filter(isCreatedByDefault)
    .map((cardType) => ({
      id: newId(),
      userId: entry.userId,
      languagePair: entry.languagePair,
      createdAt: entry.createdAt,
      updatedAt: entry.createdAt,
      entryId: entry.id,
      cardType: cardType.id,
      exerciseVariant: cardType.exerciseVariant,
    }));
}
