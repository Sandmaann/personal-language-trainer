import type { Clock } from '../../application/ports/clock';
import type { Timestamp } from '../../domain/record';

/** Test clock: returns a fixed time until it is moved with `set`. */
export interface FixedClock extends Clock {
  set: (timestamp: Timestamp) => void;
}

export function createFixedClock(start: Timestamp = '2026-01-01T00:00:00.000Z'): FixedClock {
  let current = start;
  return {
    now: () => current,
    set: (timestamp) => {
      current = timestamp;
    },
  };
}
