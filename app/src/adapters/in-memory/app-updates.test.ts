import { describe, expect, it, vi } from 'vitest';
import { createInMemoryAppUpdates } from './app-updates';

describe('in-memory app updates', () => {
  it('emits the current state, then each announcement', () => {
    const updates = createInMemoryAppUpdates();
    const next = vi.fn();

    const unsubscribe = updates.watch({ next, error: vi.fn() });
    updates.announce();
    unsubscribe();
    updates.announce();

    expect(next.mock.calls).toEqual([[false], [true]]);
  });

  it('counts applied updates', async () => {
    const updates = createInMemoryAppUpdates();

    await updates.apply();

    expect(updates.appliedCount).toBe(1);
  });
});
