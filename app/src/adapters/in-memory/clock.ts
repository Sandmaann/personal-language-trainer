import type { Clock } from '../../application/ports/clock';
import type { Timestamp } from '../../domain/record';

/** Test clock: returns a fixed time until it is moved with `set`; the offset is fixed too. */
export interface FixedClock extends Clock {
  set: (timestamp: Timestamp) => void;
}

export function createFixedClock(
  start: Timestamp = '2026-01-01T00:00:00.000Z',
  utcOffsetMinutes = 0,
): FixedClock {
  let current = start;
  return {
    now: () => current,
    utcOffsetMinutes: () => utcOffsetMinutes,
    set: (timestamp) => {
      current = timestamp;
    },
  };
}
