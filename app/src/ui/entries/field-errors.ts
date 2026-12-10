import type { EntryFieldError } from '../../domain/entry-fields';

/** Form messages per field; the form offers only known fields, so only missing ones show. */
export function fieldErrors(
  errors: readonly EntryFieldError[],
  missing: string,
): Record<string, string> {
  return Object.fromEntries(
    errors.flatMap((error) => (error.reason === 'missing-field' ? [[error.field, missing]] : [])),
  );
}
