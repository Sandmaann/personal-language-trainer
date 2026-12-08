import type { AppUpdates } from '../../application/ports/app-updates';
import type { Observer } from '../../application/ports/observer';

export interface InMemoryAppUpdates extends AppUpdates {
  /** Simulates a new version becoming ready. */
  announce: () => void;
  /** How often `apply` was called. */
  readonly appliedCount: number;
}

export function createInMemoryAppUpdates(): InMemoryAppUpdates {
  const observers = new Set<Observer<boolean>>();
  let ready = false;
  let appliedCount = 0;

  return {
    watch: (observer) => {
      observers.add(observer);
      observer.next(ready);
      return () => {
        observers.delete(observer);
      };
    },
    apply: () => {
      appliedCount += 1;
      return Promise.resolve();
    },
    announce: () => {
      ready = true;
      for (const observer of observers) {
        observer.next(true);
      }
    },
    get appliedCount() {
      return appliedCount;
    },
  };
}
