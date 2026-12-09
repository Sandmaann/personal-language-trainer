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
    list: async () => {
      const stored = await db.cardStates.toArray();
      return stored.flatMap((row) => {
        const parsed = cardStateSchema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      });
    },
    save: async (state) => {
      await db.cardStates.put(state);
    },
  };
}
