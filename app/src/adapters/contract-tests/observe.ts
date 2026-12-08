import { expect, vi } from 'vitest';
import type { Observer, Unsubscribe } from '../../application/ports/observer';

export interface Observed<T> {
  values: T[];
  errors: unknown[];
  latest: () => T | undefined;
  unsubscribe: Unsubscribe;
}

/** Subscribes and records every emitted value, for watch contract tests. */
export function observe<T>(watch: (observer: Observer<T>) => Unsubscribe): Observed<T> {
  const values: T[] = [];
  const errors: unknown[] = [];
  const unsubscribe = watch({
    next: (value) => values.push(value),
    error: (error) => errors.push(error),
  });
  return { values, errors, latest: () => values.at(-1), unsubscribe };
}

/** Waits until `observed` has emitted `expected` as its latest value. */
export async function untilLatest<T>(observed: Observed<T>, expected: T): Promise<void> {
  await vi.waitFor(() => {
    expect(observed.values.length).toBeGreaterThan(0);
    expect(observed.latest()).toEqual(expected);
  });
}

/** Gives pending notifications time to arrive, to check that none does. */
export function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 50));
}
