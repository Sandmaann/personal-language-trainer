import { z } from 'zod';
import { findEntryType, type LanguageModule } from './language-module';

export const entryFieldErrorSchema = z.discriminatedUnion('reason', [
  z.object({ reason: z.literal('unknown-entry-type') }),
  z.object({ reason: z.literal('missing-field'), field: z.string() }),
  z.object({ reason: z.literal('unknown-field'), field: z.string() }),
]);
export type EntryFieldError = z.infer<typeof entryFieldErrorSchema>;

/**
 * Checks entry fields against the entry type of the module: every required field has text,
 * and no field is unknown. Expected input errors are returned, not thrown.
 */
export function validateEntryFields(
  module: LanguageModule,
  entryTypeId: string,
  fields: Readonly<Record<string, string>>,
): EntryFieldError[] {
  const entryType = findEntryType(module, entryTypeId);
  if (!entryType) return [{ reason: 'unknown-entry-type' }];

  const known = new Set(entryType.fields.map((field) => field.id));
  const missing = entryType.fields
    .filter((field) => field.required && !fields[field.id]?.trim())
    .map((field): EntryFieldError => ({ reason: 'missing-field', field: field.id }));
  const unknown = Object.keys(fields)
    .filter((field) => !known.has(field))
    .map((field): EntryFieldError => ({ reason: 'unknown-field', field }));
  return [...missing, ...unknown];
}
