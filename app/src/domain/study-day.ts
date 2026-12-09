import type { Timestamp } from './record';

/** A study day starts at 04:00 local time, so a late-night session stays one day (ADR 0010). */
export const STUDY_DAY_START_HOUR = 4;

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export interface StudyDay {
  start: Timestamp;
  end: Timestamp;
}

/**
 * The study day containing `now`, as UTC timestamps. `utcOffsetMinutes` is the local offset
 * at `now`; a daylight saving switch inside the day is ignored, because it only moves the
 * day's end by an hour.
 */
export function studyDayAt(now: Timestamp, utcOffsetMinutes: number): StudyDay {
  const offsetMs = utcOffsetMinutes * MINUTE_MS;
  const startShiftMs = STUDY_DAY_START_HOUR * 60 * MINUTE_MS;
  // In "local time minus 04:00", a study day is a plain calendar day.
  const shifted = Date.parse(now) + offsetMs - startShiftMs;
  const dayStartShifted = Math.floor(shifted / DAY_MS) * DAY_MS;
  const start = dayStartShifted + startShiftMs - offsetMs;
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + DAY_MS).toISOString(),
  };
}
