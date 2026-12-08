import { describe, expect, it } from 'vitest';
import type { SettingsRepository } from '../../application/ports/settings-repository';
import { LOCAL_USER_ID } from '../../domain/record';
import { makeSettings } from './fixtures';
import { observe, settle, untilLatest } from './observe';

export function describeSettingsRepositoryContract(
  create: () => SettingsRepository | Promise<SettingsRepository>,
): void {
  describe('SettingsRepository contract', () => {
    it('returns undefined before the first save', async () => {
      const repository = await create();
      expect(await repository.get(LOCAL_USER_ID)).toBeUndefined();
    });

    it('saves and reads the settings of a user', async () => {
      const repository = await create();
      const settings = makeSettings(1, { uiLanguage: 'de', theme: 'dark' });
      await repository.save(settings);
      expect(await repository.get(LOCAL_USER_ID)).toEqual(settings);
    });

    it('keeps one settings record per user', async () => {
      const repository = await create();
      await repository.save(makeSettings(1));
      const replacement = makeSettings(2, { theme: 'light' });
      await repository.save(replacement);
      const otherUser = makeSettings(3, { userId: 'someone-else', uiLanguage: 'en' });
      await repository.save(otherUser);

      expect(await repository.get(LOCAL_USER_ID)).toEqual(replacement);
      expect(await repository.get('someone-else')).toEqual(otherUser);
    });

    it('emits the current settings and again after a save', async () => {
      const repository = await create();
      const observed = observe<unknown>((observer) => repository.watch(LOCAL_USER_ID, observer));
      await untilLatest(observed, undefined);

      const settings = makeSettings(1, { theme: 'dark' });
      await repository.save(settings);
      await untilLatest(observed, settings);
      expect(observed.errors).toEqual([]);
      observed.unsubscribe();
    });

    it('does not emit settings of another user', async () => {
      const repository = await create();
      const observed = observe<unknown>((observer) => repository.watch(LOCAL_USER_ID, observer));
      await untilLatest(observed, undefined);

      await repository.save(makeSettings(1, { userId: 'someone-else' }));
      await settle();
      expect(observed.values.every((value) => value === undefined)).toBe(true);
      observed.unsubscribe();
    });

    it('stops emitting after unsubscribe', async () => {
      const repository = await create();
      const observed = observe<unknown>((observer) => repository.watch(LOCAL_USER_ID, observer));
      await untilLatest(observed, undefined);
      observed.unsubscribe();
      const count = observed.values.length;

      await repository.save(makeSettings(1));
      await settle();
      expect(observed.values).toHaveLength(count);
    });
  });
}
