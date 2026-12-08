import { z } from 'zod';
import {
  DEFAULT_SETTINGS_VALUES,
  settingsValuesSchema,
  type SettingsValues,
} from '../../domain/settings';
import type { SettingsDependencies } from './dependencies';

export const updateSettingsInputSchema = settingsValuesSchema.partial().strict();
export type UpdateSettingsInput = z.input<typeof updateSettingsInputSchema>;

export const updateSettingsOutputSchema = settingsValuesSchema;
export type UpdateSettingsOutput = SettingsValues;

/**
 * Changes some settings values and returns all of them. Invalid input is a programming
 * error (the UI offers only valid choices), so it throws instead of returning an error value.
 */
export async function updateSettings(
  { settingsRepository, clock, idGenerator, userId, languagePair }: SettingsDependencies,
  input: UpdateSettingsInput,
): Promise<UpdateSettingsOutput> {
  const changes = updateSettingsInputSchema.parse(input);
  const now = clock.now();
  const existing = await settingsRepository.get(userId);
  const values = settingsValuesSchema.parse({
    ...(existing ?? DEFAULT_SETTINGS_VALUES),
    ...changes,
  });

  await settingsRepository.save(
    existing
      ? { ...existing, ...values, updatedAt: now }
      : {
          id: idGenerator.newId(),
          userId,
          languagePair,
          createdAt: now,
          updatedAt: now,
          ...values,
        },
  );

  return updateSettingsOutputSchema.parse({ uiLanguage: values.uiLanguage, theme: values.theme });
}
