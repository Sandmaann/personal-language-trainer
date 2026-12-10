import { describe, expect, it } from 'vitest';
import { studyDayAt } from './study-day';

describe('studyDayAt', () => {
  it('starts at 04:00 UTC without offset', () => {
    expect(studyDayAt('2026-12-10T12:00:00.000Z', 0)).toEqual({
      start: '2026-12-10T04:00:00.000Z',
      end: '2026-12-11T04:00:00.000Z',
    });
  });

  it('counts a rating after midnight but before 04:00 to the previous day', () => {
    expect(studyDayAt('2026-12-11T03:59:59.999Z', 0).start).toBe('2026-12-10T04:00:00.000Z');
    expect(studyDayAt('2026-12-11T04:00:00.000Z', 0).start).toBe('2026-12-11T04:00:00.000Z');
  });

  it('uses local time: 04:00 CET is 03:00 UTC', () => {
    // 01:30 local on 11 Dec still belongs to 10 Dec.
    expect(studyDayAt('2026-12-11T00:30:00.000Z', 60)).toEqual({
      start: '2026-12-10T03:00:00.000Z',
      end: '2026-12-11T03:00:00.000Z',
    });
    expect(studyDayAt('2026-12-11T03:00:00.000Z', 60).start).toBe('2026-12-11T03:00:00.000Z');
  });

  it('handles offsets west of UTC', () => {
    // 22:00 local (UTC-5) on 10 Dec = 03:00 UTC on 11 Dec.
    expect(studyDayAt('2026-12-11T03:00:00.000Z', -300).start).toBe('2026-12-10T09:00:00.000Z');
  });
});
