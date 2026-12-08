import { describe, expect, it, vi } from 'vitest';
import { createServiceWorkerUpdates, type RegisterServiceWorker } from './service-worker-updates';

function fakeRegistration() {
  let needRefresh: () => void = () => undefined;
  const updateServiceWorker = vi.fn<(reloadPage?: boolean) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const register: RegisterServiceWorker = (options) => {
    needRefresh = options.onNeedRefresh;
    return updateServiceWorker;
  };
  return {
    register,
    updateServiceWorker,
    announce: () => {
      needRefresh();
    },
  };
}

describe('service worker updates', () => {
  it('reports no update until the service worker has one waiting', () => {
    const registration = fakeRegistration();
    const updates = createServiceWorkerUpdates(registration.register);
    const next = vi.fn();

    updates.watch({ next, error: vi.fn() });

    expect(next).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('tells every watcher when a new version is waiting', () => {
    const registration = fakeRegistration();
    const updates = createServiceWorkerUpdates(registration.register);
    const first = vi.fn();
    const second = vi.fn();
    updates.watch({ next: first, error: vi.fn() });
    updates.watch({ next: second, error: vi.fn() });

    registration.announce();

    expect(first).toHaveBeenLastCalledWith(true);
    expect(second).toHaveBeenLastCalledWith(true);
  });

  it('gives late watchers the current state right away', () => {
    const registration = fakeRegistration();
    const updates = createServiceWorkerUpdates(registration.register);
    registration.announce();
    const next = vi.fn();

    updates.watch({ next, error: vi.fn() });

    expect(next).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('stops notifying after unsubscribe', () => {
    const registration = fakeRegistration();
    const updates = createServiceWorkerUpdates(registration.register);
    const next = vi.fn();
    const unsubscribe = updates.watch({ next, error: vi.fn() });

    unsubscribe();
    registration.announce();

    expect(next).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('activates the waiting version with a reload', async () => {
    const registration = fakeRegistration();
    const updates = createServiceWorkerUpdates(registration.register);

    await updates.apply();

    expect(registration.updateServiceWorker).toHaveBeenCalledExactlyOnceWith(true);
  });
});
