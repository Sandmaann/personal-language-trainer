import type { CardStateRepository } from '../../application/ports/card-state-repository';
import { cardStateSchema } from '../../domain/scheduling';
import type { AppDatabase } from './database';

export function createDexieCardStateRepository(db: AppDatabase): CardStateRepository {
  return {
    get: async (cardId) => {
      const stored = await db.cardStates.get(cardId);
      // An unreadable cache row counts as missing, so it is rebuilt from the log.
      const parsed = cardStateSchema.safeParse(stored);
      return parsed.success ? parsed.data : undefined;
    },
    save: async (state) => {
      await db.cardStates.put(state);
    },
  };
}
