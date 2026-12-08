import type { Timestamp } from '../../domain/record';

export interface Clock {
  /** Current time as an ISO 8601 timestamp. */
  now: () => Timestamp;
}
