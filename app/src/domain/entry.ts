import { z } from 'zod';
import { moduleIdSchema } from './module-id';
import { baseRecordSchema, timestampSchema, uuidSchema } from './record';

/** Reference to a stored media file. Media stays empty in the MVP (SPEC §6). */
export const mediaRefSchema = z.object({ id: uuidSchema });
export type MediaRef = z.infer<typeof mediaRefSchema>;

export const entryMediaSchema = z.object({
  audio: z.array(mediaRefSchema),
  image: z.array(mediaRefSchema),
  video: z.array(mediaRefSchema),
});
export type EntryMedia = z.infer<typeof entryMediaSchema>;

export const EMPTY_MEDIA: EntryMedia = { audio: [], image: [], video: [] };

export const provenanceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('manual') }),
  z.object({
    kind: z.literal('import'),
    source: z.string().min(1),
    importedAt: timestampSchema,
    licence: z.string().min(1).optional(),
  }),
  z.object({
    kind: z.literal('ai'),
    promptVersion: z.string().min(1),
    generatedAt: timestampSchema,
    source: z.string().min(1).optional(),
  }),
]);
export type Provenance = z.infer<typeof provenanceSchema>;

/** Longest text of one field; keeps entries, exports and imports reasonably sized. */
export const MAX_FIELD_LENGTH = 2000;

export const entrySchema = baseRecordSchema.extend({
  /** Entry type of the language module; it defines which fields exist. */
  entryType: moduleIdSchema,
  /** Content fields, keyed by field ID of the entry type. */
  fields: z.record(z.string(), z.string()),
  categoryIds: z.array(uuidSchema),
  media: entryMediaSchema,
  provenance: provenanceSchema,
});
export type Entry = z.infer<typeof entrySchema>;
