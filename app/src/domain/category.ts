import { z } from 'zod';
import { baseRecordSchema } from './record';

export const categorySchema = baseRecordSchema.extend({
  name: z.string().min(1),
  /** E.g. `Level` in `Level: N4`; `null` for a value-only category. */
  group: z.string().min(1).nullable(),
  /** System categories come from the language module and cannot be deleted (SPEC §6). */
  kind: z.enum(['system', 'own']),
  /** Reserved for a later hierarchy; categories have one level for now (SPEC §6). */
  parentId: z.null(),
});
export type Category = z.infer<typeof categorySchema>;
