import type { Uuid } from '../../domain/record';

export interface IdGenerator {
  newId: () => Uuid;
}
