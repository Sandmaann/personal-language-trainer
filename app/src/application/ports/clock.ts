import type { Timestamp } from '../../domain/record';

export interface Clock {
  /** Current time as an ISO 8601 timestamp. */
  now: () => Timestamp;
  /** Local offset from UTC in minutes at that moment (e.g. 60 for CET), for the study day. */
  utcOffsetMinutes: (at: Timestamp) => number;
}
