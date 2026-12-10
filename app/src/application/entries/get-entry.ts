import { z } from 'zod';
import { isDeletedEntry } from '../../domain/entry';
import { uuidSchema } from '../../domain/record';
import type { EntryDependencies } from './dependencies';

export const getEntryInputSchema = z.object({ entryId: z.string() }).strict();
export type GetEntryInput = z.input<typeof getEntryInputSchema>;

export const entryViewSchema = z.object({
  id: uuidSchema,
  entryType: z.string(),
  fields: z.record(z.string(), z.string()),
  categoryIds: z.array(uuidSchema),
  suspended: z.boolean(),
});
export type EntryView = z.infer<typeof entryViewSchema>;

export const getEntryOutputSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), entry: entryViewSchema }),
  z.object({ ok: z.literal(false), error: z.literal('not-found') }),
]);
export type GetEntryOutput = z.infer<typeof getEntryOutputSchema>;

/** One entry for display; an unknown or malformed ID (e.g. from the URL) is "not found". */
export async function getEntry(
  dependencies: Pick<EntryDependencies, 'entryRepository'>,
  input: GetEntryInput,
): Promise<GetEntryOutput> {
  const { entryId } = getEntryInputSchema.parse(input);
  const valid = uuidSchema.safeParse(entryId);
  const entry = valid.success ? await dependencies.entryRepository.get(valid.data) : undefined;
  if (!entry || isDeletedEntry(entry)) {
    return getEntryOutputSchema.parse({ ok: false, error: 'not-found' });
  }
  const { id, entryType, fields, categoryIds } = entry;
  return getEntryOutputSchema.parse({
    ok: true,
    entry: { id, entryType, fields, categoryIds, suspended: entry.suspended === true },
  });
}
