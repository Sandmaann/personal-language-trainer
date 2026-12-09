import { z } from 'zod';

/**
 * Owner of every record until accounts exist (SPEC §6). Defined only here so the later
 * account migration has exactly one value to replace.
 */
export const LOCAL_USER_ID = 'local';

export const uuidSchema = z.uuid();
export type Uuid = z.infer<typeof uuidSchema>;

/** BCP 47 language tag such as `de` or `ja`. */
export const languageTagSchema = z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/);

export const languagePairSchema = z.object({
  source: languageTagSchema,
  target: languageTagSchema,
});
export type LanguagePair = z.infer<typeof languagePairSchema>;

export const DEFAULT_LANGUAGE_PAIR: LanguagePair = { source: 'de', target: 'ja' };

export const timestampSchema = z.iso.datetime();
export type Timestamp = z.infer<typeof timestampSchema>;

/** Fields every stored record carries (SPEC §6). */
export const baseRecordSchema = z.object({
  id: uuidSchema,
  userId: z.string().min(1),
  languagePair: languagePairSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type BaseRecord = z.infer<typeof baseRecordSchema>;
