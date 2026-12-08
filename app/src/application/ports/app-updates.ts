import type { Observer, Unsubscribe } from './observer';

/** New app versions: the service worker in the app, a fake in tests. */
export interface AppUpdates {
  /** Emits `true` once a new version is ready to be activated. */
  watch: (observer: Observer<boolean>) => Unsubscribe;
  /** Activates the waiting version and reloads the app. Only call it when the learner asks. */
  apply: () => Promise<void>;
}
