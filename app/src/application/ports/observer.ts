/** Receives the current value right away and again after every change. */
export interface Observer<T> {
  next: (value: T) => void;
  error: (error: unknown) => void;
}

export type Unsubscribe = () => void;
