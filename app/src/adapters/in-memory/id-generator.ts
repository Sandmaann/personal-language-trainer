import type { IdGenerator } from '../../application/ports/id-generator';

/** Test id generator: predictable UUIDs 00000000-0000-4000-8000-000000000001, …002, … */
export function createSequentialIdGenerator(): IdGenerator {
  let counter = 0;
  return {
    newId: () => {
      counter += 1;
      return `00000000-0000-4000-8000-${counter.toString().padStart(12, '0')}`;
    },
  };
}
