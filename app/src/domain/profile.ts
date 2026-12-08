import { z } from 'zod';
import { baseRecordSchema } from './record';

export const profileSchema = baseRecordSchema.extend({
  /** Self-declared level, used only as context (SPEC §2: no placement test). */
  level: z.string().min(1).nullable(),
});
export type Profile = z.infer<typeof profileSchema>;
