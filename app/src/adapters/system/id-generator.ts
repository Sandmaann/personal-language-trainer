import type { IdGenerator } from '../../application/ports/id-generator';

export function createCryptoIdGenerator(): IdGenerator {
  return { newId: () => crypto.randomUUID() };
}
