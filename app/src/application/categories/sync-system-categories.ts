import { z } from 'zod';
import type { Category } from '../../domain/category';
import type { LanguageModule } from '../../domain/language-module';
import { uuidSchema, type LanguagePair } from '../../domain/record';
import type { CategoryRepository } from '../ports/category-repository';
import type { Clock } from '../ports/clock';

export interface SyncSystemCategoriesDependencies {
  categoryRepository: CategoryRepository;
  clock: Clock;
  userId: string;
  languagePair: LanguagePair;
  languageModule: LanguageModule;
}

export const syncSystemCategoriesOutputSchema = z.object({ createdIds: z.array(uuidSchema) });
export type SyncSystemCategoriesOutput = z.infer<typeof syncSystemCategoriesOutputSchema>;

/**
 * Creates the module's system categories that are missing, with their fixed IDs (ADR 0007).
 * Existing ones stay as they are, so running it at every start changes nothing after the first.
 * Names are stored in English; the module provides the translations for display.
 */
export async function syncSystemCategories({
  categoryRepository,
  clock,
  userId,
  languagePair,
  languageModule,
}: SyncSystemCategoriesDependencies): Promise<SyncSystemCategoriesOutput> {
  const createdIds: string[] = [];
  for (const category of languageModule.systemCategories) {
    if (await categoryRepository.get(category.id)) continue;
    const now = clock.now();
    const record: Category = {
      id: category.id,
      userId,
      languagePair,
      createdAt: now,
      updatedAt: now,
      name: category.name.en,
      group: category.group?.en ?? null,
      kind: 'system',
      parentId: null,
    };
    await categoryRepository.save(record);
    createdIds.push(category.id);
  }
  return syncSystemCategoriesOutputSchema.parse({ createdIds });
}
