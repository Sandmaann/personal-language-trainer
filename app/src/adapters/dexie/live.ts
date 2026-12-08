import { liveQuery } from 'dexie';
import type { Observer, Unsubscribe } from '../../application/ports/observer';

/** Runs `query` now and again whenever the data it read changes. */
export function watchQuery<T>(query: () => Promise<T>, observer: Observer<T>): Unsubscribe {
  const subscription = liveQuery(query).subscribe({
    next: (value) => {
      observer.next(value);
    },
    error: (error: unknown) => {
      observer.error(error);
    },
  });
  return () => {
    subscription.unsubscribe();
  };
}
