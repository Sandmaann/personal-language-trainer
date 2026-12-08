import { useEffect, useState } from 'react';
import type { Observer, Unsubscribe } from '../../application/ports/observer';

export type WatchState<T> =
  { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: unknown };

type Watch<T> = (observer: Observer<T>) => Unsubscribe;

const LOADING = { status: 'loading' } as const;

/**
 * Subscribes to a repository or use-case `watch` function and returns its latest value as
 * React state. Pass a stable function (module level, from context, or `useCallback`): a new
 * function resubscribes.
 */
export function useWatch<T>(watch: Watch<T>): WatchState<T> {
  // The state remembers which watch produced it, so a new watch shows "loading" at once.
  const [current, setCurrent] = useState<{ watch: Watch<T>; state: WatchState<T> }>({
    watch,
    state: LOADING,
  });

  useEffect(
    () =>
      watch({
        next: (value) => {
          setCurrent({ watch, state: { status: 'ready', value } });
        },
        error: (error) => {
          setCurrent({ watch, state: { status: 'error', error } });
        },
      }),
    [watch],
  );

  return current.watch === watch ? current.state : LOADING;
}
