import { describe, expect, it, vi } from 'vitest';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { DEFAULT_SETTINGS_VALUES, type SettingsValues } from '../../domain/settings';
import type { SettingsRepository } from '../ports/settings-repository';
import { watchSettings } from './watch-settings';

const saved = {
  id: '00000000-0000-4000-8000-000000000001',
  userId: LOCAL_USER_ID,
  languagePair: DEFAULT_LANGUAGE_PAIR,
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  uiLanguage: 'en',
  theme: 'light',
} as const;

describe('watchSettings', () => {
  it('emits the defaults while nothing is saved, then the saved values', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    const values: SettingsValues[] = [];
    const unsubscribe = watchSettings(
      { settingsRepository, userId: LOCAL_USER_ID },
      { next: (value) => values.push(value), error: () => undefined },
    );
    await vi.waitFor(() => {
      expect(values).toEqual([DEFAULT_SETTINGS_VALUES]);
    });

    await settingsRepository.save(saved);

    await vi.waitFor(() => {
      expect(values.at(-1)).toEqual({ uiLanguage: 'en', theme: 'light' });
    });
    unsubscribe();
  });

  it('emits changed key bindings', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    await settingsRepository.save({ ...saved, keyBindings: { extra1: 'n' } });
    const values: SettingsValues[] = [];

    const unsubscribe = watchSettings(
      { settingsRepository, userId: LOCAL_USER_ID },
      { next: (value) => values.push(value), error: () => undefined },
    );

    await vi.waitFor(() => {
      expect(values.at(-1)).toEqual({
        uiLanguage: 'en',
        theme: 'light',
        keyBindings: { extra1: 'n' },
      });
    });
    unsubscribe();
  });

  it('emits the preselection setting once it was changed', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    await settingsRepository.save({ ...saved, preselectRecentCategories: false });
    const values: SettingsValues[] = [];

    const unsubscribe = watchSettings(
      { settingsRepository, userId: LOCAL_USER_ID },
      { next: (value) => values.push(value), error: () => undefined },
    );

    await vi.waitFor(() => {
      expect(values.at(-1)).toEqual({
        uiLanguage: 'en',
        theme: 'light',
        preselectRecentCategories: false,
      });
    });
    unsubscribe();
  });

  it('reports saved values that do not match the schema as an error', async () => {
    const settingsRepository = createInMemorySettingsRepository();
    await settingsRepository.save({ ...saved, theme: 'blue' } as unknown as typeof saved);
    const errors: unknown[] = [];

    const unsubscribe = watchSettings(
      { settingsRepository, userId: LOCAL_USER_ID },
      { next: () => undefined, error: (error) => errors.push(error) },
    );

    await vi.waitFor(() => {
      expect(errors).toHaveLength(1);
    });
    unsubscribe();
  });

  it('passes repository errors on', () => {
    const failure = new Error('storage unavailable');
    const settingsRepository: SettingsRepository = {
      get: () => Promise.resolve(undefined),
      save: () => Promise.resolve(),
      watch: (_userId, observer) => {
        observer.error(failure);
        return () => undefined;
      },
    };
    const errors: unknown[] = [];

    watchSettings(
      { settingsRepository, userId: LOCAL_USER_ID },
      { next: () => undefined, error: (error) => errors.push(error) },
    );

    expect(errors).toEqual([failure]);
  });
});
