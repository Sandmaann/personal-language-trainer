import { z } from 'zod';
import { baseRecordSchema, timestampSchema, uuidSchema } from './record';

/** Schema version stored on each event, so old events stay readable after format changes (SPEC §6). */
export const REVIEW_EVENT_SCHEMA_VERSION = 1;

const eventBaseSchema = baseRecordSchema.extend({
  cardId: uuidSchema,
  occurredAt: timestampSchema,
  eventSchemaVersion: z.number().int().positive(),
});

export const ratingSchema = z.enum(['again', 'hard', 'good', 'easy']);
export type Rating = z.infer<typeof ratingSchema>;

export const ratingEventSchema = eventBaseSchema.extend({
  type: z.literal('rating'),
  rating: ratingSchema,
  /** "Don't know" counts as Again but is stored separately (SPEC §9). */
  dontKnow: z.boolean(),
  /** Option the learner picked in a multiple-choice exercise. */
  chosenOptionId: z.string().min(1).optional(),
});
export type RatingEvent = z.infer<typeof ratingEventSchema>;

export const refreshEventSchema = eventBaseSchema.extend({
  type: z.literal('refresh'),
  /** Re-entry answer; does not affect scheduling (SPEC §9). */
  result: z.enum(['knew', 'didnt-know']),
});
export type RefreshEvent = z.infer<typeof refreshEventSchema>;

export const reviewEventSchema = z.discriminatedUnion('type', [
  ratingEventSchema,
  refreshEventSchema,
]);
export type ReviewEvent = z.infer<typeof reviewEventSchema>;
