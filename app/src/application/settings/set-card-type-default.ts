import { z } from 'zod';
import {
  chosenCardTypes,
  defaultCardTypes,
  withCardTypeChoice,
} from '../../domain/card-type-rules';
import type { LanguageModule } from '../../domain/language-module';
import { moduleIdSchema } from '../../domain/module-id';
import { DEFAULT_SETTINGS_VALUES } from '../../domain/settings';
import type { SettingsDependencies } from './dependencies';
import { updateSettings, type UpdateSettingsOutput } from './update-settings';

export const setCardTypeDefaultInputSchema = z
  .object({
    entryType: moduleIdSchema,
    /** `null` goes back to the module default. */
    cardTypes: z.array(moduleIdSchema).min(1).nullable(),
  })
  .strict();
export type SetCardTypeDefaultInput = z.input<typeof setCardTypeDefaultInputSchema>;

/**
 * Sets which card types new entries of one entry type get (SPEC §6, #54). Only a choice that
 * differs from the module is stored, so module updates still apply (ADR 0014). Builds on the
 * stored settings, not on what the caller saw; callers run changes one after another. A card
 * type of another entry type is a programming error and throws.
 */
export async function setCardTypeDefault(
  dependencies: SettingsDependencies & { languageModule: LanguageModule },
  input: SetCardTypeDefaultInput,
): Promise<UpdateSettingsOutput> {
  const { entryType, cardTypes } = setCardTypeDefaultInputSchema.parse(input);
  const { languageModule } = dependencies;
  const chosen = cardTypes && chosenCardTypes(languageModule, entryType, cardTypes);
  if (cardTypes && chosen?.length !== new Set(cardTypes).size) {
    throw new Error(`Card types ${cardTypes.join(', ')} do not all belong to "${entryType}"`);
  }
  const moduleDefault = defaultCardTypes(languageModule, entryType, {
    settings: {},
    categories: [],
  });
  const differs = chosen !== null && chosen.join() !== moduleDefault.join();
  const stored = await dependencies.settingsRepository.get(dependencies.userId);
  const cardTypeDefaults = withCardTypeChoice(
    (stored ?? DEFAULT_SETTINGS_VALUES).cardTypeDefaults,
    entryType,
    differs ? chosen : undefined,
  );
  return updateSettings(dependencies, { cardTypeDefaults });
}
