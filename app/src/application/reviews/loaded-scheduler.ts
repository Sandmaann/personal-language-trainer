import type { Scheduler } from '../../domain/scheduling';

/** The scheduler once it is loaded, or undefined if loading failed (ADR 0009). */
export async function loadedScheduler(pending: Promise<Scheduler>): Promise<Scheduler | undefined> {
  try {
    return await pending;
  } catch {
    return undefined;
  }
}
