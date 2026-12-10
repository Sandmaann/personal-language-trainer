import type { Observer, Unsubscribe } from '../../application/ports/observer';

/**
 * Map-backed record store shared by the in-memory repositories. Records are cloned on the
 * way in and out, so callers cannot change stored state by mutating objects, as with IndexedDB.
 */
export interface InMemoryStore<T> {
  get: (key: string) => T | undefined;
  has: (key: string) => boolean;
  all: () => T[];
  put: (record: T) => void;
  remove: (key: string) => void;
  /** Emits `query()` asynchronously now and after every change, like Dexie's `liveQuery`. */
  watch: <V>(query: () => V, observer: Observer<V>) => Unsubscribe;
}

export function createInMemoryStore<T>(keyOf: (record: T) => string): InMemoryStore<T> {
  const records = new Map<string, T>();
  const subscribers = new Set<() => void>();
  const notifyAll = () => {
    subscribers.forEach((notify) => {
      notify();
    });
  };

  return {
    get: (key) => {
      const record = records.get(key);
      return record === undefined ? undefined : structuredClone(record);
    },
    has: (key) => records.has(key),
    all: () => [...records.values()].map((record) => structuredClone(record)),
    put: (record) => {
      records.set(keyOf(record), structuredClone(record));
      notifyAll();
    },
    remove: (key) => {
      if (records.delete(key)) notifyAll();
    },
    watch: (query, observer) => {
      let active = true;
      const notify = () => {
        queueMicrotask(() => {
          if (!active) return;
          try {
            observer.next(query());
          } catch (error) {
            observer.error(error);
          }
        });
      };
      subscribers.add(notify);
      notify();
      return () => {
        active = false;
        subscribers.delete(notify);
      };
    },
  };
}
