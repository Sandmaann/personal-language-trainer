import { describe, expect, it } from 'vitest';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createScheduler } from '../../domain/scheduling';
import { previewNextDue } from './preview-next-due';

const CARD_ID = '00000000-0000-4000-8000-000000000001';
const NOW = '2026-12-10T08:00:00.000Z';

describe('previewNextDue', () => {
  it('returns the due date a new card gets for the answer', async () => {
    const scheduler = createScheduler();
    const dependencies = { clock: createFixedClock(NOW), scheduler };

    expect(await previewNextDue(dependencies, { cardId: CARD_ID, answer: 'good' })).toEqual({
      ok: true,
      now: NOW,
      due: '2026-12-14T08:00:00.000Z',
    });
  });

  it('schedules "don\'t know" like Again', async () => {
    const dependencies = { clock: createFixedClock(NOW), scheduler: createScheduler() };
    const again = await previewNextDue(dependencies, { cardId: CARD_ID, answer: 'again' });
    const dontKnow = await previewNextDue(dependencies, { cardId: CARD_ID, answer: 'dont-know' });
    expect(dontKnow).toEqual(again);
    expect(again).toMatchObject({ due: '2026-12-10T08:01:00.000Z' });
  });

  it('returns a clear error when the scheduler failed to load', async () => {
    const failed = Promise.reject(new Error('no model'));
    failed.catch(() => undefined);
    const dependencies = { clock: createFixedClock(NOW), scheduler: failed };

    expect(await previewNextDue(dependencies, { cardId: CARD_ID, answer: 'good' })).toEqual({
      ok: false,
      error: 'scheduler-unavailable',
    });
  });

  it('throws on malformed input', async () => {
    const dependencies = { clock: createFixedClock(NOW), scheduler: createScheduler() };
    await expect(previewNextDue(dependencies, { cardId: 'x', answer: 'good' })).rejects.toThrow();
  });
});
