import type { Card } from './card';
import type { Entry } from './entry';
import { cardTypesForEntryType, type LanguageModule } from './language-module';
import type { Timestamp, Uuid } from './record';

/**
 * One card per chosen card type of the entry's type, in module order (SPEC §6); IDs of other
 * entry types are ignored. Cards share owner and language pair with their entry; IDs and creation
 * time come from the caller, so the domain stays free of side effects.
 */
export function createCardsForEntry(
  module: Pick<LanguageModule, 'cardTypes'>,
  entry: Pick<Entry, 'id' | 'userId' | 'languagePair' | 'entryType'>,
  cardTypeIds: readonly string[],
  newId: () => Uuid,
  createdAt: Timestamp,
): Card[] {
  const chosen = new Set(cardTypeIds);
  return cardTypesForEntryType(module, entry.entryType)
    .filter((cardType) => chosen.has(cardType.id))
    .map((cardType) => ({
      id: newId(),
      userId: entry.userId,
      languagePair: entry.languagePair,
      createdAt,
      updatedAt: createdAt,
      entryId: entry.id,
      cardType: cardType.id,
      exerciseVariant: cardType.exerciseVariant,
    }));
}
