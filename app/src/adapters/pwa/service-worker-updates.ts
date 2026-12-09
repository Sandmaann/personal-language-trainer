import type { AppUpdates } from '../../application/ports/app-updates';
import type { Observer } from '../../application/ports/observer';

/** The part of `registerSW` from `virtual:pwa-register` this adapter needs. */
export type RegisterServiceWorker = (options: {
  onNeedRefresh: () => void;
}) => (reloadPage?: boolean) => Promise<void>;

/**
 * Registers the service worker and reports waiting versions. Registration errors are ignored
 * on purpose: without a service worker the app still works, just without offline support.
 */
export function createServiceWorkerUpdates(register: RegisterServiceWorker): AppUpdates {
  const observers = new Set<Observer<boolean>>();
  let ready = false;

  const updateServiceWorker = register({
    onNeedRefresh: () => {
      ready = true;
      for (const observer of observers) {
        observer.next(true);
      }
    },
  });

  return {
    watch: (observer) => {
      observers.add(observer);
      observer.next(ready);
      return () => {
        observers.delete(observer);
      };
    },
    apply: () => updateServiceWorker(true),
  };
}
