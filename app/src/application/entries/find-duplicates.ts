import { z } from 'zod';
import { duplicateKeyFields, findDuplicateEntries } from '../../domain/duplicate-entries';
import { MAX_FIELD_LENGTH } from '../../domain/entry';
import { findEntryType } from '../../domain/language-module';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const findDuplicatesInputSchema = z
  .object({
    entryType: z.string(),
    fields: z.record(z.string(), z.string().max(MAX_FIELD_LENGTH)),
    /** The entry being edited, so it does not match itself. */
    excludeEntryId: uuidSchema.optional(),
  })
  .strict();
export type FindDuplicatesInput = z.input<typeof findDuplicatesInputSchema>;

export const findDuplicatesOutputSchema = z.object({
  matches: z.array(
    z.object({
      entryId: uuidSchema,
      level: z.enum(['strong', 'light']),
      /** Main field of the existing entry, so the learner recognises it. */
      text: z.string(),
    }),
  ),
});
export type FindDuplicatesOutput = z.infer<typeof findDuplicatesOutputSchema>;

/** Existing entries that look like the input, strong matches first (SPEC §6, #13). */
export async function findDuplicates(
  dependencies: Pick<EntryDependencies, 'entryRepository' | 'languageModule' | 'parseRubyText'>,
  input: FindDuplicatesInput,
): Promise<FindDuplicatesOutput> {
  const { entryType, fields, excludeEntryId } = findDuplicatesInputSchema.parse(input);
  const type = findEntryType(dependencies.languageModule, entryType);
  if (!type) return { matches: [] };

  const entries = await dependencies.entryRepository.list();
  const matches = findDuplicateEntries(
    type,
    dependencies.parseRubyText,
    { fields, ...(excludeEntryId && { excludeEntryId }) },
    entries,
  );
  const main = duplicateKeyFields(type).main;
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return findDuplicatesOutputSchema.parse({
    matches: matches.map((match) => ({
      ...match,
      text: (main && byId.get(match.entryId)?.fields[main]) ?? '',
    })),
  });
}
