import type { Uuid } from '../../domain/record';
import type { CardState } from '../../domain/scheduling';

/**
 * Cache of derived card state (ADR 0009). It may be empty or lose rows at any time: the
 * review log is the source of truth, and missing state is rebuilt from it.
 */
export interface CardStateRepository {
  /** Undefined when no state is stored or the stored row is no longer valid. */
  get: (cardId: Uuid) => Promise<CardState | undefined>;
  /** All valid stored states; unreadable rows are left out, like in `get`. */
  list: () => Promise<CardState[]>;
  /** Inserts or replaces the state of the card. */
  save: (state: CardState) => Promise<void>;
}
