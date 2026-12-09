import { describe, expect, it } from 'vitest';
import { createFixedClock } from '../../adapters/in-memory/clock';
import { createSequentialIdGenerator } from '../../adapters/in-memory/id-generator';
import { createInMemorySettingsRepository } from '../../adapters/in-memory/settings-repository';
import { DEFAULT_LANGUAGE_PAIR, LOCAL_USER_ID } from '../../domain/record';
import { updateSettings, type UpdateSettingsInput } from './update-settings';

function setup() {
  const clock = createFixedClock('2026-12-08T10:00:00.000Z');
  const settingsRepository = createInMemorySettingsRepository();
  const dependencies = {
    settingsRepository,
    clock,
    idGenerator: createSequentialIdGenerator(),
    userId: LOCAL_USER_ID,
    languagePair: DEFAULT_LANGUAGE_PAIR,
  };
  return { clock, settingsRepository, dependencies };
}

describe('updateSettings', () => {
  it('creates the settings record on the first change, with defaults for the rest', async () => {
    const { settingsRepository, dependencies } = setup();

    const result = await updateSettings(dependencies, { theme: 'dark' });

    expect(result).toEqual({ uiLanguage: 'system', theme: 'dark' });
    expect(await settingsRepository.get(LOCAL_USER_ID)).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      userId: LOCAL_USER_ID,
      languagePair: DEFAULT_LANGUAGE_PAIR,
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:00:00.000Z',
      uiLanguage: 'system',
      theme: 'dark',
    });
  });

  it('changes only the given values and keeps id and createdAt', async () => {
    const { clock, settingsRepository, dependencies } = setup();
    await updateSettings(dependencies, { theme: 'dark' });
    clock.set('2026-12-09T08:00:00.000Z');

    const result = await updateSettings(dependencies, { uiLanguage: 'de' });

    expect(result).toEqual({ uiLanguage: 'de', theme: 'dark' });
    expect(await settingsRepository.get(LOCAL_USER_ID)).toMatchObject({
      id: '00000000-0000-4000-8000-000000000001',
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-09T08:00:00.000Z',
    });
  });

  it('saves changed key bindings', async () => {
    const { settingsRepository, dependencies } = setup();

    const result = await updateSettings(dependencies, { keyBindings: { flip: 'f' } });

    expect(result).toEqual({ uiLanguage: 'system', theme: 'system', keyBindings: { flip: 'f' } });
    expect(await settingsRepository.get(LOCAL_USER_ID)).toMatchObject({
      keyBindings: { flip: 'f' },
    });
  });

  it.each([
    { theme: 'blue' },
    { uiLanguage: 'ja' },
    { fontSize: 'large' },
    { keyBindings: { flip: '1' } },
  ])('rejects invalid input %j and saves nothing', async (input) => {
    const { settingsRepository, dependencies } = setup();

    await expect(updateSettings(dependencies, input as UpdateSettingsInput)).rejects.toThrow();
    expect(await settingsRepository.get(LOCAL_USER_ID)).toBeUndefined();
  });
});
