import { act, render, screen } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import type { Observer } from '../../application/ports/observer';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { useWatch, type WatchState } from './use-watch';

function describeState(state: WatchState<unknown>): string {
  if (state.status === 'ready') return `ready: ${JSON.stringify(state.value)}`;
  if (state.status === 'error') return `error: ${String(state.error)}`;
  return 'loading';
}

function SettingsTheme({ userId }: { userId: string }) {
  const [repository] = useState(createInMemorySettingsRepository);
  const watch = useCallback(
    (observer: Observer<unknown>) =>
      repository.watch(userId, {
        next: (settings) => {
          observer.next(settings?.theme ?? 'none');
        },
        error: observer.error,
      }),
    [repository, userId],
  );
  const state = useWatch(watch);

  const save = () =>
    repository.save({
      id: '00000000-0000-4000-8000-000000000001',
      userId,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:00:00.000Z',
      uiLanguage: 'system',
      theme: 'dark',
    });

  return (
    <>
      <p>{describeState(state)}</p>
      <button type="button" onClick={() => void save()}>
        save
      </button>
    </>
  );
}

describe('useWatch', () => {
  it('shows loading, then the current value, then the value after a change', async () => {
    render(<SettingsTheme userId={LOCAL_USER_ID} />);
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('ready: "none"')).toBeInTheDocument();

    act(() => {
      screen.getByRole('button', { name: 'save' }).click();
    });

    expect(await screen.findByText('ready: "dark"')).toBeInTheDocument();
  });

  it('shows loading again when the watch function changes', async () => {
    const { rerender } = render(<SettingsTheme userId={LOCAL_USER_ID} />);
    await screen.findByText('ready: "none"');

    rerender(<SettingsTheme userId="someone-else" />);

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('ready: "none"')).toBeInTheDocument();
  });

  it('shows an error emitted by the watch', () => {
    const failure = new Error('storage unavailable');
    const watch = (observer: Observer<unknown>) => {
      queueMicrotask(() => {
        observer.error(failure);
      });
      return () => undefined;
    };
    function Failing() {
      return <p>{describeState(useWatch(watch))}</p>;
    }

    render(<Failing />);

    return expect(screen.findByText('error: Error: storage unavailable')).resolves.toBeVisible();
  });

  it('unsubscribes on unmount', () => {
    const unsubscribe = vi.fn();
    const watch = () => unsubscribe;
    function Watching() {
      return <p>{describeState(useWatch(watch))}</p>;
    }

    const { unmount } = render(<Watching />);
    unmount();

    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
